import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { adoptOwnerCourses, toChatListRow } from './chats';
import { saveMap } from './courseBuilds';
import { finishAttempt } from './courseModuleRuns';
import { replaceModulePack } from './coursePackEdits';
import { passwordsToKeysModule } from './lib/fixtures/secretStorageModules';
import { createMemoryDatabase } from './lib/memoryDatabase.fixture';

import type { DefaultFunctionArgs, RegisteredMutation } from 'convex/server';
import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx } from './_generated/server';

const owner = 'user-owner';

type Handler<Input extends DefaultFunctionArgs> = (context: MutationCtx, input: Input) => Promise<unknown>;

const readHandler = <Input extends DefaultFunctionArgs>(
  registered: RegisteredMutation<'internal', Input, Promise<unknown>>
) => (registered as unknown as { _handler: Handler<Input> })._handler;

const conceptIds = passwordsToKeysModule.conceptIds ?? [];

function forbidModuleReads(context: MutationCtx): MutationCtx {
  const query = (table: string) => {
    if (table === 'courseModules') throw new Error('The chat list read whole modules');
    return context.db.query(table as 'chats');
  };
  return { ...context, db: { ...context.db, query } } as MutationCtx;
}

async function seedCourse(context: MutationCtx): Promise<Id<'courses'>> {
  const courseId = await context.db.insert('courses', {
    slug: 'secret-storage',
    ownerId: owner,
    topic: 'Secret storage',
    kind: 'concept',
    status: 'ready'
  });
  await context.db.insert('courseModules', {
    courseId,
    n: 1,
    status: 'ready',
    outline: {},
    pack: passwordsToKeysModule
  });
  await context.db.insert('courseModules', { courseId, n: 2, status: 'failed', outline: {} });
  return courseId;
}

async function readOnlyChat(context: MutationCtx): Promise<Doc<'chats'>> {
  const [chat] = await context.db.query('chats').collect();
  return chat;
}

describe('saved module counts', () => {
  it('fills in an older course once, and then lists its chat without reading modules', async () => {
    const context = createMemoryDatabase().context as unknown as MutationCtx;
    await seedCourse(context);
    await adoptOwnerCourses(context, owner);
    const listRow = await toChatListRow(forbidModuleReads(context), await readOnlyChat(context));
    assert.deepEqual(listRow.course?.modules, { total: 2, ready: 1, conceptCount: conceptIds.length });
  });

  it('counts the modules of a course that has no saved counts yet', async () => {
    const context = createMemoryDatabase().context as unknown as MutationCtx;
    await seedCourse(context);
    const chatId = await context.db.insert('chats', {
      ownerId: owner,
      title: 'Secret storage',
      courseId: 'secret-storage',
      updatedAt: 1
    });
    const chat = await context.db.get(chatId);
    assert.ok(chat);
    assert.equal((await toChatListRow(context, chat)).course?.modules?.ready, 1);
  });

  it('keeps the counts right while an agent writes the modules', async () => {
    const context = createMemoryDatabase().context as unknown as MutationCtx;
    const requestId = await context.db.insert('courseRequests', {
      ownerId: owner,
      topic: 'Secret storage',
      status: 'researching',
      stepsDone: [],
      origin: 'chat',
      updatedAt: 1
    });
    await readHandler(saveMap)(context, {
      ownerId: owner,
      requestId,
      map: {},
      moduleOutlines: [
        { id: 'm1', n: 1, title: 'Keys', summary: 'Keys' },
        { id: 'm2', n: 2, title: 'Salts', summary: 'Salts' }
      ]
    });
    await adoptOwnerCourses(context, owner);
    await readHandler(finishAttempt)(context, {
      ownerId: owner,
      requestId,
      moduleId: 'm1',
      attempt: 1,
      fate: 'pass',
      pack: passwordsToKeysModule,
      results: []
    });
    const [course] = await context.db.query('courses').collect();
    assert.deepEqual(course.moduleProgress, { total: 2, ready: 1, conceptCount: conceptIds.length });
  });

  it('follows a replaced module', async () => {
    const context = createMemoryDatabase().context as unknown as MutationCtx;
    const courseId = await seedCourse(context);
    await adoptOwnerCourses(context, owner);
    const pack = { ...passwordsToKeysModule, conceptIds: [...conceptIds, 'one-more-concept'] };
    const replacement = await readHandler(replaceModulePack)(context, { courseId, moduleNumber: 1, pack });
    assert.deepEqual(replacement, { status: 'replace' });
    assert.equal((await context.db.get(courseId))?.moduleProgress?.conceptCount, conceptIds.length + 1);
  });
});
