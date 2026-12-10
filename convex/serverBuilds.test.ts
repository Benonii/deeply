import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { getFunctionName } from 'convex/server';

import { saveMap, saveResearch, readState } from './courseBuilds';
import { insertRequest } from './courseRequests';
import { readMappedState } from './mcp/engineState';
import { describeCourseRequest } from './mcp/format';
import { takeOverUnclaimedRequest } from './serverBuilds';
import { toRequestCard } from './lib/courseCards';
import { createMemoryDatabase } from './lib/memoryDatabase.fixture';
import { readWeekStartAt, WEEKLY_ALLOWANCE_MICROS } from './lib/billingPolicy';
import { SERVER_BUILT_REFUSAL, settleServerBuiltRequest } from './lib/serverBuilds';

import type { FunctionReference } from 'convex/server';
import type { Id } from './_generated/dataModel';
import type { ActionCtx, MutationCtx } from './_generated/server';
import type { CourseRequestOrigin, EngineStateView } from './lib/types';

const owner = 'user-owner';

const THIRTY_MINUTES = 30 * 60 * 1000;

const HOUR = 60 * 60 * 1000;

type OwnedRequestHandler<Result> = (
  context: MutationCtx,
  input: { ownerId: string; requestId: string; [field: string]: unknown }
) => Promise<Result>;

function readHandler<Result>(registered: unknown): OwnedRequestHandler<Result> {
  return (registered as { _handler: OwnedRequestHandler<Result> })._handler;
}

async function startRequest(context: MutationCtx, origin: CourseRequestOrigin = 'chat') {
  const chatId = await context.db.insert('chats', { ownerId: owner, title: 'Raft consensus', updatedAt: 1 });
  const requestId = await insertRequest(context, { ownerId: owner, topic: 'Raft consensus', origin }, chatId);
  return { chatId, requestId };
}

function listScheduledNames(scheduledCalls: { functionReference: unknown }[]): string[] {
  return scheduledCalls.map((call) => getFunctionName(call.functionReference as FunctionReference<'mutation'>));
}

function toActionContext(context: MutationCtx): ActionCtx {
  const runQuery = (_reference: unknown, input: { ownerId: string; requestId: string }) =>
    readHandler<EngineStateView | null>(readState)(context, input);
  return { runQuery } as unknown as ActionCtx;
}

const realNow = Date.now;
let now = 1_000_000;

beforeEach(() => {
  now = 1_000_000;
  Date.now = () => now;
  delete process.env.SERVER_BUILD_DELAY_SECONDS;
});

afterEach(() => {
  Date.now = realNow;
});

describe('the server build fallback', () => {
  it('schedules a build 30 minutes after a chat request is made', async () => {
    const { context, scheduledCalls } = createMemoryDatabase();
    const { requestId } = await startRequest(context);

    assert.deepEqual(listScheduledNames(scheduledCalls), ['serverBuilds:buildIfUnclaimed']);
    assert.equal(scheduledCalls[0].delay, THIRTY_MINUTES);
    assert.deepEqual(scheduledCalls[0].functionArguments, { requestId });
    assert.equal((await context.db.get(requestId))?.serverBuildAt, now + THIRTY_MINUTES);
  });

  it('does not schedule a build for a request a Claude started itself', async () => {
    const { context, scheduledCalls } = createMemoryDatabase();
    const { requestId } = await startRequest(context, 'claude');

    assert.deepEqual(scheduledCalls, []);
    assert.equal((await context.db.get(requestId))?.serverBuildAt, undefined);
  });

  it('builds an unclaimed request on the server when the timer fires', async () => {
    const { context, scheduledCalls, listRows } = createMemoryDatabase();
    const { chatId, requestId } = await startRequest(context);
    now += THIRTY_MINUTES;

    const outcome = await takeOverUnclaimedRequest(context, requestId);

    assert.equal(outcome.kind, 'started');
    const request = await context.db.get(requestId);
    assert.equal(request?.isServerBuilt, true);
    assert.equal(request?.status, 'writing');
    const [course] = listRows('courses');
    assert.equal(request?.courseId, course._id);
    assert.equal(course.status, 'queued');
    assert.equal(course.topic, 'Raft consensus');
    assert.equal((await context.db.get(chatId))?.courseId, course.slug);
    assert.deepEqual(listScheduledNames(scheduledCalls).slice(1), ['generate/actions:plan', 'generate/state:watchdog']);
  });

  it('keeps a request queued and checks again in an hour when the user cannot pay for the build', async () => {
    const { context, scheduledCalls, listRows } = createMemoryDatabase();
    const { requestId } = await startRequest(context);
    await context.db.insert('wallets', {
      userId: owner,
      credits: 0,
      lifetimePurchased: 0,
      weekStartAt: readWeekStartAt(now),
      weekSpentMicros: WEEKLY_ALLOWANCE_MICROS.free
    });
    now += THIRTY_MINUTES;

    assert.deepEqual(await takeOverUnclaimedRequest(context, requestId), { kind: 'deferred', retryAfterMs: HOUR });
    assert.deepEqual(listRows('courses'), []);
    const request = await context.db.get(requestId);
    assert.equal(request?.isServerBuilt, undefined);
    assert.equal(request?.serverBuildAt, now + HOUR);
    assert.deepEqual(listScheduledNames(scheduledCalls).slice(1), ['serverBuilds:buildIfUnclaimed']);
  });

  it('leaves a request alone when a Claude claimed it first', async () => {
    const { context, scheduledCalls, listRows } = createMemoryDatabase();
    const { requestId } = await startRequest(context);
    await readHandler(saveResearch)(context, { ownerId: owner, requestId, sources: [] });
    now += THIRTY_MINUTES;

    assert.deepEqual(await takeOverUnclaimedRequest(context, requestId), { kind: 'claimed' });
    assert.deepEqual(listRows('courses'), []);
    assert.equal((await context.db.get(requestId))?.isServerBuilt, undefined);
    assert.equal(scheduledCalls.length, 1);
  });

  it('does nothing when the request was deleted before the timer fired', async () => {
    const { context, listRows } = createMemoryDatabase();
    const { requestId } = await startRequest(context);
    await context.db.delete(requestId);

    assert.deepEqual(await takeOverUnclaimedRequest(context, requestId), { kind: 'missing' });
    assert.deepEqual(listRows('courses'), []);
  });

  it('builds a request only once when the timer fires twice', async () => {
    const { context, listRows } = createMemoryDatabase();
    const { requestId } = await startRequest(context);
    await takeOverUnclaimedRequest(context, requestId);

    assert.deepEqual(await takeOverUnclaimedRequest(context, requestId), { kind: 'claimed' });
    assert.equal(listRows('courses').length, 1);
  });

  it('gives a sub-course the parent course it hangs under', async () => {
    const { context, listRows } = createMemoryDatabase();
    const parentChatId = await context.db.insert('chats', { ownerId: owner, title: 'Raft', updatedAt: 1 });
    const chatId = await context.db.insert('chats', { ownerId: owner, title: 'Log matching', updatedAt: 1 });
    const parent = { courseId: 'raft-consensus', chatId: parentChatId, anchor: { moduleId: 'm1' } };
    const requestId = await insertRequest(
      context,
      { ownerId: owner, topic: 'Log matching', origin: 'chat' },
      chatId,
      parent
    );

    await takeOverUnclaimedRequest(context, requestId);

    assert.equal(listRows('courses')[0].parentCourseId, 'raft-consensus');
  });

  it('reads the delay from SERVER_BUILD_DELAY_SECONDS when it is set', async () => {
    process.env.SERVER_BUILD_DELAY_SECONDS = '20';
    const { context, scheduledCalls } = createMemoryDatabase();
    await startRequest(context);

    assert.equal(scheduledCalls[0].delay, 20_000);
  });
});

describe('a Claude calling the tools after Deeply took a request over', () => {
  async function takenOver() {
    const database = createMemoryDatabase();
    const { requestId } = await startRequest(database.context);
    await takeOverUnclaimedRequest(database.context, requestId);
    return { ...database, requestId };
  }

  it('gets a refusal from submit_research and nothing changes', async () => {
    const { context, requestId } = await takenOver();
    const before = await context.db.get(requestId);

    const saved = await readHandler(saveResearch)(context, { ownerId: owner, requestId, sources: [] });

    assert.deepEqual(saved, { status: 'serverBuilt' });
    assert.deepEqual(await context.db.get(requestId), before);
  });

  it('gets a refusal from submit_concept_map', async () => {
    const { context, requestId } = await takenOver();
    const saved = await readHandler(saveMap)(context, { ownerId: owner, requestId, map: {}, moduleOutlines: [] });

    assert.deepEqual(saved, { status: 'serverBuilt' });
  });

  it('gets the refusal from the module and publish tools', async () => {
    const { context, requestId } = await takenOver();
    const loaded = await readMappedState({ actionContext: toActionContext(context), userId: owner }, requestId);

    assert.deepEqual(loaded, { kind: 'failed', message: SERVER_BUILT_REFUSAL });
  });

  it('reads that Deeply is building it in course_status', async () => {
    const { context, requestId } = await takenOver();
    const state = await readHandler<EngineStateView | null>(readState)(context, { ownerId: owner, requestId });

    assert.match(describeCourseRequest(state?.request ?? assert.fail('no state')), /Built by: Deeply/);
  });
});

describe('the course card for a request', () => {
  it('says when Deeply will build it while it waits for a Claude', async () => {
    const { context } = createMemoryDatabase();
    const { requestId } = await startRequest(context);
    const request = (await context.db.get(requestId)) ?? assert.fail('no request');
    const card = toRequestCard(request, null, null);

    assert.deepEqual(card.pickup, { kind: 'waitingForClaude', serverBuildAt: 1_000_000 + THIRTY_MINUTES });
    assert.equal(card.status.kind, 'building');
  });

  it('shows the server build and then the finished course', async () => {
    const { context } = createMemoryDatabase();
    const { requestId } = await startRequest(context);
    await takeOverUnclaimedRequest(context, requestId);
    const request = await context.db.get(requestId);
    const courseId = request?.courseId as Id<'courses'>;
    await context.db.patch(courseId, { status: 'writing' });

    const building = toRequestCard(request ?? assert.fail('no request'), await context.db.get(courseId), null);
    assert.deepEqual(building.pickup, { kind: 'builtByDeeply' });
    assert.deepEqual(building.status, {
      kind: 'building',
      stage: 'writing',
      stepsDone: ['queued', 'researching', 'mapping']
    });

    await context.db.patch(courseId, { status: 'ready' });
    await settleServerBuiltRequest(context, courseId, { status: 'published' });
    const settled = await context.db.get(requestId);
    assert.equal(settled?.status, 'published');
    assert.equal(
      toRequestCard(settled ?? assert.fail('no request'), await context.db.get(courseId), null).status.kind,
      'ready'
    );
  });

  it('marks the request failed when the server build fails', async () => {
    const { context } = createMemoryDatabase();
    const { requestId } = await startRequest(context);
    await takeOverUnclaimedRequest(context, requestId);
    const courseId = (await context.db.get(requestId))?.courseId as Id<'courses'>;

    await settleServerBuiltRequest(context, courseId, { status: 'failed', error: 'Planning stalled.' });

    const request = await context.db.get(requestId);
    assert.equal(request?.status, 'failed');
    assert.equal(request?.error, 'Planning stalled.');
  });
});
