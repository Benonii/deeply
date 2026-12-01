import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readChatCourseState } from './chatCourses';
import { toChatListRow, toChatSummary } from './chats';
import { saveMap } from './courseBuilds';
import { createMemoryDatabase } from './lib/memoryDatabase.fixture';
import { MISSING_CHAT_PROBLEM, NO_COURSE_PROBLEM } from './lib/subCourses';
import { listSubCourseChats, removeChat } from './subCourseRows';
import { startSubCourse } from './subCourses';

import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx } from './_generated/server';
import type { StartSubCourseOutcome } from './lib/types';

const owner = 'user-owner';

const stranger = 'user-stranger';

const anchor = { moduleId: 'm2', sectionId: 'ghash', quote: 'GHASH multiplies in GF(2^128).' };

type SaveMapHandler = (
  context: MutationCtx,
  input: { ownerId: string; requestId: string; map: unknown; moduleOutlines: unknown[] }
) => Promise<{ status: string; slug?: string }>;

function insertChat(context: MutationCtx, fields: Partial<Doc<'chats'>>): Promise<Id<'chats'>> {
  return context.db.insert('chats', { ownerId: owner, title: 'Split custody secret storage', updatedAt: 1, ...fields });
}

function readChat(context: MutationCtx, chatId: Id<'chats'>): Promise<Doc<'chats'> | null> {
  return context.db.get(chatId);
}

function expectStarted(outcome: StartSubCourseOutcome) {
  if (outcome.kind !== 'started') throw new Error(`Expected a started sub-course, got ${JSON.stringify(outcome)}`);
  return outcome;
}

async function startFrom(context: MutationCtx, parentChatId: string, topic = 'AES-GCM and GF(2^128) multiply') {
  return startSubCourse(context, owner, { parentChatId, topic, goal: 'follow the GHASH math', anchor });
}

describe('starting a sub-course', () => {
  it('creates a child chat under the parent and a queued request that names the parent', async () => {
    const { context, listRows } = createMemoryDatabase();
    const parentChatId = await insertChat(context, { courseId: 'split-custody-secret-storage' });
    const parentBefore = await readChat(context, parentChatId);
    const started = expectStarted(await startFrom(context, parentChatId));

    assert.equal(started.parentChatId, parentChatId);
    const child = await readChat(context, started.chatId);
    assert.equal(child?.parentChatId, parentChatId);
    assert.equal(child?.title, 'AES-GCM and GF(2^128) multiply');
    assert.equal(child?.requestId, started.requestId);
    const request = await context.db.get(started.requestId);
    assert.equal(request?.status, 'queued');
    assert.equal(request?.origin, 'chat');
    assert.equal(request?.chatId, started.chatId);
    assert.equal(request?.goal, 'follow the GHASH math');
    assert.deepEqual(request?.parent, { courseId: 'split-custody-secret-storage', chatId: parentChatId, anchor });
    assert.deepEqual(await readChat(context, parentChatId), parentBefore);
    const lines = listRows('chatMessages');
    assert.equal(lines.length, 1);
    assert.equal(lines[0]?.chatId, parentChatId);
    assert.equal(lines[0]?.role, 'assistant');
    assert.deepEqual(lines[0]?.parts, [
      { type: 'data-sub-course', data: { chatId: started.chatId, topic: 'AES-GCM and GF(2^128) multiply' } }
    ]);
  });

  it('posts the building line in the top parent when started from a sub-course', async () => {
    const { context, listRows } = createMemoryDatabase();
    const topChatId = await insertChat(context, { courseId: 'split-custody-secret-storage' });
    const first = expectStarted(await startFrom(context, topChatId));
    await context.db.patch(first.chatId, { courseId: 'aes-gcm-and-gf-2-128-multiply' });
    const second = expectStarted(await startFrom(context, first.chatId, 'Carry-less multiplication'));
    const lines = listRows('chatMessages');
    assert.deepEqual(
      lines.map((line) => line.chatId),
      [topChatId, topChatId]
    );
    assert.deepEqual(lines[1]?.parts, [
      { type: 'data-sub-course', data: { chatId: second.chatId, topic: 'Carry-less multiplication' } }
    ]);
  });

  it('starts from a built-in course, keyed by its built-in id', async () => {
    const { context } = createMemoryDatabase();
    const parentChatId = await insertChat(context, { courseId: 'convex', title: 'How Convex works' });
    const started = expectStarted(await startFrom(context, parentChatId, 'Sync protocol in depth'));
    const request = await context.db.get(started.requestId);
    assert.equal(request?.parent?.courseId, 'convex');
  });

  it('flattens a sub-course of a sub-course onto the top parent, anchored where it started', async () => {
    const { context } = createMemoryDatabase();
    const topChatId = await insertChat(context, { courseId: 'split-custody-secret-storage' });
    const first = expectStarted(await startFrom(context, topChatId));
    await context.db.patch(first.chatId, { courseId: 'aes-gcm-and-gf-2-128-multiply' });

    const second = expectStarted(await startFrom(context, first.chatId, 'Carry-less multiplication'));

    assert.equal(second.parentChatId, topChatId);
    assert.equal((await readChat(context, second.chatId))?.parentChatId, topChatId);
    const request = await context.db.get(second.requestId);
    assert.deepEqual(request?.parent, { courseId: 'aes-gcm-and-gf-2-128-multiply', chatId: topChatId, anchor });
    const children = await listSubCourseChats(context, topChatId);
    assert.deepEqual(children.map((child) => child._id).sort(), [first.chatId, second.chatId].sort());
    assert.deepEqual(await listSubCourseChats(context, first.chatId), []);
  });

  it('refuses a chat that belongs to someone else and writes nothing', async () => {
    const { context, listRows } = createMemoryDatabase();
    const parentChatId = await insertChat(context, { ownerId: stranger, courseId: 'convex' });
    const outcome = await startFrom(context, parentChatId);
    assert.deepEqual(outcome, { kind: 'rejected', problem: MISSING_CHAT_PROBLEM });
    assert.equal(listRows('chats').length, 1);
    assert.equal(listRows('courseRequests').length, 0);
  });

  it('refuses an id that is not a chat id', async () => {
    const { context } = createMemoryDatabase();
    const outcome = await startFrom(context, 'courseRequests:1');
    assert.deepEqual(outcome, { kind: 'rejected', problem: MISSING_CHAT_PROBLEM });
  });

  it('refuses a chat with no course, and a sub-course still being built', async () => {
    const { context } = createMemoryDatabase();
    const plainChatId = await insertChat(context, { title: 'New chat' });
    assert.deepEqual(await startFrom(context, plainChatId), { kind: 'rejected', problem: NO_COURSE_PROBLEM });

    const parentChatId = await insertChat(context, { courseId: 'convex' });
    const building = expectStarted(await startFrom(context, parentChatId));
    assert.deepEqual(await startFrom(context, building.chatId), { kind: 'rejected', problem: NO_COURSE_PROBLEM });
  });

  it('refuses to start when the top parent is gone', async () => {
    const { context } = createMemoryDatabase();
    const parentChatId = await insertChat(context, { courseId: 'convex' });
    const child = expectStarted(await startFrom(context, parentChatId));
    await context.db.patch(child.chatId, { courseId: 'sync-protocol' });
    await context.db.delete(parentChatId);
    assert.deepEqual(await startFrom(context, child.chatId), { kind: 'rejected', problem: MISSING_CHAT_PROBLEM });
  });

  it('records the parent course on the course the build creates', async () => {
    const { context } = createMemoryDatabase();
    const parentChatId = await insertChat(context, { courseId: 'split-custody-secret-storage' });
    const started = expectStarted(await startFrom(context, parentChatId));
    await context.db.patch(started.requestId, { status: 'researching' });
    const handler = (saveMap as unknown as { _handler: SaveMapHandler })._handler;
    const outline = { id: 'm1', n: 1, title: 'Fields', summary: 'What GF(2^128) is' };
    const saved = await handler(context, {
      ownerId: owner,
      requestId: started.requestId,
      map: {},
      moduleOutlines: [outline]
    });

    const course = await context.db
      .query('courses')
      .withIndex('by_slug', (indexRange) => indexRange.eq('slug', saved.slug ?? ''))
      .unique();
    assert.equal(course?.parentCourseId, 'split-custody-secret-storage');
    assert.equal((await readChat(context, started.chatId))?.courseId, saved.slug);
    assert.equal((await readChat(context, started.chatId))?.parentChatId, parentChatId);
  });
});

async function seedChatContent(context: MutationCtx, chatId: Id<'chats'>) {
  const messageId = await context.db.insert('chatMessages', {
    chatId,
    role: 'user',
    parts: [{ type: 'text', text: 'go deeper on GHASH' }],
    createdAt: 2
  });
  await context.db.insert('chatImages', {
    ownerId: owner,
    chatId,
    messageId,
    storageId: `storage-${chatId}` as Id<'_storage'>,
    mediaType: 'image/png',
    width: 10,
    height: 10,
    byteSize: 100,
    filename: 'field.png',
    createdAt: 2
  });
  await context.db.insert('quizAttempts', {
    chatId,
    courseId: 'convex',
    moduleId: 'm1',
    answers: [],
    scoreByConcept: {},
    completedAt: 3
  });
}

async function seedParentWithSubCourses(context: MutationCtx) {
  const parentChatId = await insertChat(context, { courseId: 'convex' });
  const first = expectStarted(await startFrom(context, parentChatId));
  const second = expectStarted(await startFrom(context, parentChatId, 'HKDF in depth'));
  for (const chatId of [parentChatId, first.chatId, second.chatId]) await seedChatContent(context, chatId);
  const parent = await readChat(context, parentChatId);
  if (!parent) throw new Error('Parent chat missing');
  return { parent, first, second };
}

describe('deleting a chat with sub-courses', () => {
  it('asks what to do with the sub-courses and deletes nothing until told', async () => {
    const { context, listRows } = createMemoryDatabase();
    const { parent } = await seedParentWithSubCourses(context);
    const outcome = await removeChat(context, parent, undefined);
    assert.deepEqual(outcome, { kind: 'choice needed', subCourseCount: 2 });
    assert.equal(listRows('chats').length, 3);
    assert.equal(listRows('chatMessages').length, 5);
  });

  it('deletes the sub-courses with the parent when asked to', async () => {
    const { context, listRows, deletedStorageIds } = createMemoryDatabase();
    const { parent, first, second } = await seedParentWithSubCourses(context);
    const outcome = await removeChat(context, parent, 'delete');

    assert.equal(outcome.kind, 'removed');
    assert.deepEqual(listRows('chats'), []);
    assert.deepEqual(listRows('chatMessages'), []);
    assert.deepEqual(listRows('chatImages'), []);
    assert.deepEqual(listRows('quizAttempts'), []);
    assert.equal(deletedStorageIds.length, 3);
    for (const requestId of [first.requestId, second.requestId]) assert.equal(await context.db.get(requestId), null);
    assert.deepEqual(listRows('courseRequests'), []);
  });

  it('moves the sub-courses to the top level when asked to', async () => {
    const { context, listRows } = createMemoryDatabase();
    const { parent, first, second } = await seedParentWithSubCourses(context);
    const outcome = await removeChat(context, parent, 'moveToTop');

    assert.deepEqual(outcome, {
      kind: 'removed',
      removedChatIds: [parent._id],
      movedChatIds: [second.chatId, first.chatId],
      removedCourseIds: []
    });
    assert.equal(await readChat(context, parent._id), null);
    for (const started of [first, second]) {
      const child = await readChat(context, started.chatId);
      assert.equal(child?.parentChatId, undefined);
      assert.equal(child?.requestId, started.requestId);
    }
    assert.equal(listRows('chatMessages').length, 2);
  });

  it('deletes a chat with no sub-courses without asking, as before', async () => {
    const { context, listRows } = createMemoryDatabase();
    const chatId = await insertChat(context, { courseId: 'convex' });
    await seedChatContent(context, chatId);
    const chat = await readChat(context, chatId);
    if (!chat) throw new Error('Chat missing');
    assert.deepEqual(await removeChat(context, chat, undefined), {
      kind: 'removed',
      removedChatIds: [chatId],
      movedChatIds: [],
      removedCourseIds: []
    });
    assert.deepEqual(listRows('chats'), []);
  });

  it('deletes a single sub-course and leaves its parent alone', async () => {
    const { context, listRows } = createMemoryDatabase();
    const { parent, first } = await seedParentWithSubCourses(context);
    const child = await readChat(context, first.chatId);
    if (!child) throw new Error('Sub-course chat missing');
    await removeChat(context, child, undefined);
    assert.deepEqual(await readChat(context, parent._id), parent);
    assert.equal(listRows('chats').length, 2);
  });
});

describe('chats saved before sub-courses existed', () => {
  it('still load, as top-level chats', async () => {
    const { context } = createMemoryDatabase();
    const chatId = await insertChat(context, { courseId: 'convex', title: 'How Convex works' });
    const chat = await readChat(context, chatId);
    if (!chat) throw new Error('Chat missing');
    assert.equal('parentChatId' in chat, false);
    assert.equal(toChatSummary(chat).parentChatId, null);
    const row = await toChatListRow(context, chat);
    assert.equal(row.parentChatId, null);
    assert.equal(row.course?.kind, 'builtin');
    assert.deepEqual(await listSubCourseChats(context, chatId), []);
  });
});

async function insertMastery(context: MutationCtx, courseId: string, conceptId: string) {
  await context.db.insert('mastery', {
    deviceId: 'device-1',
    userId: owner,
    courseId,
    conceptId,
    attempts: 1,
    correct: 1,
    lastResult: 'pass',
    card: {} as Doc<'mastery'>['card'],
    updatedAt: 1
  });
}

async function insertReadyCourse(context: MutationCtx, slug: string, parentCourseId?: string) {
  await context.db.insert('courses', {
    slug,
    ownerId: owner,
    topic: slug,
    kind: 'concept',
    status: 'ready',
    ...(parentCourseId ? { parentCourseId } : {})
  });
}

describe('sub-course progress', () => {
  it('never counts toward the parent course', async () => {
    const { context } = createMemoryDatabase();
    await insertReadyCourse(context, 'split-custody');
    await insertReadyCourse(context, 'aes-gcm', 'split-custody');
    const parentChatId = await insertChat(context, { courseId: 'split-custody' });
    const childChatId = await insertChat(context, { courseId: 'aes-gcm', parentChatId, title: 'AES-GCM' });
    await insertMastery(context, 'g-split-custody', 'shamir-shares');
    for (const conceptId of ['ghash', 'gf-multiply', 'nonce-reuse'])
      await insertMastery(context, 'g-aes-gcm', conceptId);

    const parentChat = await readChat(context, parentChatId);
    const childChat = await readChat(context, childChatId);
    if (!parentChat || !childChat) throw new Error('Chat missing');
    assert.equal((await readChatCourseState(context, parentChat))?.conceptsPassed, 1);
    assert.equal((await readChatCourseState(context, childChat))?.conceptsPassed, 3);
  });

  it('keeps a built-in parent at its own progress', async () => {
    const { context } = createMemoryDatabase();
    await insertReadyCourse(context, 'sync-protocol', 'convex');
    const parentChatId = await insertChat(context, { courseId: 'convex' });
    await insertChat(context, { courseId: 'sync-protocol', parentChatId, title: 'Sync protocol' });
    await insertMastery(context, 'g-sync-protocol', 'transitions');
    const parentChat = await readChat(context, parentChatId);
    if (!parentChat) throw new Error('Chat missing');
    assert.equal((await readChatCourseState(context, parentChat))?.conceptsPassed, 0);
  });
});
