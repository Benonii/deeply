import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { adoptOwnerCourses } from './chats';
import { readState, saveMap, saveResearch } from './courseBuilds';
import { beginAttempt } from './courseModuleRuns';
import { publishCourse } from './coursePublish';
import { createMemoryDatabase } from './lib/memoryDatabase.fixture';
import { removeChat } from './subCourseRows';
import { startSubCourse } from './subCourses';

import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx } from './_generated/server';

const owner = 'user-owner';

const stranger = 'user-stranger';

type Handler = (context: MutationCtx, input: Record<string, unknown>) => Promise<unknown>;

function readHandler(registered: unknown): Handler {
  return (registered as { _handler: Handler })._handler;
}

async function readChat(context: MutationCtx, chatId: Id<'chats'>): Promise<Doc<'chats'>> {
  const chat = await context.db.get(chatId);
  if (!chat) throw new Error(`Chat ${chatId} missing`);
  return chat;
}

async function seedLearnerRows(context: MutationCtx, userId: string, courseId: string) {
  const learner = { userId, courseId, updatedAt: 1 };
  await context.db.insert('mastery', {
    ...learner,
    deviceId: 'device-1',
    conceptId: 'ghash',
    attempts: 1,
    correct: 1,
    lastResult: 'pass',
    card: {} as Doc<'mastery'>['card']
  });
  await context.db.insert('conceptActivity', {
    ...learner,
    deviceId: 'device-1',
    moduleId: 'm1',
    conceptId: 'ghash',
    subjectId: 'quiz-1',
    detail: {} as Doc<'conceptActivity'>['detail']
  });
  await context.db.insert('quickCheckAnswers', {
    ...learner,
    moduleId: 'm1',
    checkId: 'c1',
    choice: 0,
    isCorrect: true
  });
  await context.db.insert('asks', {
    ...learner,
    moduleId: 'm1',
    sectionId: 's1',
    quote: 'GHASH',
    question: 'Why?',
    answer: 'Because.',
    conceptIds: [],
    status: 'answered'
  });
}

async function seedProgress(context: MutationCtx) {
  return context.db.insert('progress', {
    deviceId: 'device-1',
    userId: owner,
    done: { 'g-aes-gcm:m1': true, 'g-hkdf:m1': true, 'convex:mental-model': true },
    challenges: { 'g-aes-gcm:c1': true, 'convex:c1': true },
    updatedAt: 1
  });
}

async function buildCourse(context: MutationCtx, requestId: Id<'courseRequests'>, slugTopic: string) {
  await readHandler(saveResearch)(context, { ownerId: owner, requestId, sources: [] });
  await context.db.patch(requestId, { status: 'researching', topic: slugTopic });
  const saved = (await readHandler(saveMap)(context, {
    ownerId: owner,
    requestId,
    map: {},
    moduleOutlines: [{ id: 'm1', n: 1, title: 'Fields', summary: 'What GF(2^128) is' }]
  })) as { slug: string };
  const request = await context.db.get(requestId);
  if (!request?.courseId) throw new Error('Build made no course');
  await context.db.insert('generationEvents', { courseId: request.courseId, message: 'planned', level: 'info' });
  return saved.slug;
}

async function seedParentWithSubCourses(context: MutationCtx) {
  const parentChatId = await context.db.insert('chats', {
    ownerId: owner,
    title: 'How Convex works',
    courseId: 'convex',
    updatedAt: 1
  });
  const anchor = { moduleId: 'mental-model' };
  const built = await startSubCourse(context, owner, { parentChatId, topic: 'AES-GCM', anchor });
  const queued = await startSubCourse(context, owner, { parentChatId, topic: 'HKDF', anchor });
  if (built.kind !== 'started' || queued.kind !== 'started') throw new Error('Sub-courses did not start');
  const builtSlug = await buildCourse(context, built.requestId, 'AES-GCM');
  await seedLearnerRows(context, owner, `g-${builtSlug}`);
  await seedLearnerRows(context, owner, 'convex');
  await seedLearnerRows(context, stranger, `g-${builtSlug}`);
  return { parentChatId, built, queued, builtSlug };
}

function countLearnerRows(listRows: (table: string) => Record<string, unknown>[], userId: string, courseId: string) {
  return ['mastery', 'conceptActivity', 'quickCheckAnswers', 'asks']
    .flatMap((table) => listRows(table))
    .filter((row) => row.userId === userId && row.courseId === courseId).length;
}

describe('deleting a sub-course chat', () => {
  it('deletes its built course, modules, build rows and the learner rows for that course', async () => {
    const { context, listRows } = createMemoryDatabase();
    const { built, builtSlug, parentChatId } = await seedParentWithSubCourses(context);
    const progressId = await seedProgress(context);
    const learnerCourseId = `g-${builtSlug}`;

    const outcome = await removeChat(context, await readChat(context, built.chatId), undefined);

    assert.deepEqual(outcome, {
      kind: 'removed',
      removedChatIds: [built.chatId],
      movedChatIds: [],
      removedCourseIds: [learnerCourseId]
    });
    assert.equal(await context.db.get(built.requestId), null);
    assert.equal(listRows('courses').length, 0);
    assert.equal(listRows('courseModules').length, 0);
    assert.equal(listRows('courseBuilds').length, 0);
    assert.equal(listRows('generationEvents').length, 0);
    assert.equal(countLearnerRows(listRows, owner, learnerCourseId), 0);
    assert.equal(countLearnerRows(listRows, owner, 'convex'), 4);
    assert.equal(countLearnerRows(listRows, stranger, learnerCourseId), 4);
    const progress = await context.db.get(progressId);
    assert.deepEqual(progress?.done, { 'g-hkdf:m1': true, 'convex:mental-model': true });
    assert.deepEqual(progress?.challenges, { 'convex:c1': true });
    assert.equal((await readChat(context, parentChatId)).courseId, 'convex');
  });

  it('deletes a queued request so it never builds, and the build tools refuse it cleanly', async () => {
    const { context, listRows } = createMemoryDatabase();
    const { queued } = await seedParentWithSubCourses(context);
    await removeChat(context, await readChat(context, queued.chatId), undefined);

    assert.equal(await context.db.get(queued.requestId), null);
    const input = { ownerId: owner, requestId: queued.requestId };
    assert.equal(await readHandler(readState)(context, input), null);
    assert.deepEqual(await readHandler(saveResearch)(context, { ...input, sources: [] }), { status: 'unknownRequest' });
    assert.deepEqual(await readHandler(saveMap)(context, { ...input, map: {}, moduleOutlines: [] }), {
      status: 'unknownRequest'
    });
    assert.deepEqual(await readHandler(beginAttempt)(context, { ...input, moduleId: 'm1' }), {
      status: 'unknownRequest'
    });
    const publishInput = { ...input, title: 'HKDF', tagline: '', summary: '', brand: {} };
    assert.deepEqual(await readHandler(publishCourse)(context, publishInput), { status: 'unknownRequest' });
    assert.equal(listRows('courses').length, 1);
  });
});

describe('deleting a parent with its sub-courses too', () => {
  it('deletes every sub-course course and request, keeps the built-in course, and adopts nothing back', async () => {
    const { context, listRows } = createMemoryDatabase();
    const { parentChatId, built, queued, builtSlug } = await seedParentWithSubCourses(context);
    await seedProgress(context);

    const outcome = await removeChat(context, await readChat(context, parentChatId), 'delete');

    assert.equal(outcome.kind, 'removed');
    if (outcome.kind !== 'removed') return;
    assert.deepEqual(outcome.removedCourseIds, [`g-${builtSlug}`]);
    assert.deepEqual(listRows('chats'), []);
    assert.deepEqual(listRows('courseRequests'), []);
    assert.deepEqual(listRows('courses'), []);
    assert.deepEqual(listRows('courseModules'), []);
    for (const requestId of [built.requestId, queued.requestId]) assert.equal(await context.db.get(requestId), null);
    assert.equal(countLearnerRows(listRows, owner, 'convex'), 4);
    assert.equal(await adoptOwnerCourses(context, owner), 0);
    assert.deepEqual(listRows('chats'), []);
  });

  it('keeps sub-courses and their courses when they move to the top level', async () => {
    const { context, listRows } = createMemoryDatabase();
    const { parentChatId, built, builtSlug } = await seedParentWithSubCourses(context);
    const outcome = await removeChat(context, await readChat(context, parentChatId), 'moveToTop');

    assert.equal(outcome.kind === 'removed' && outcome.removedCourseIds.length, 0);
    assert.equal(listRows('courseRequests').length, 2);
    assert.equal(listRows('courses').length, 1);
    assert.equal(countLearnerRows(listRows, owner, `g-${builtSlug}`), 4);
    assert.equal((await readChat(context, built.chatId)).courseId, builtSlug);
  });
});

describe('deleting a top-level generated course chat', () => {
  it('deletes the course so sign-in does not bring the chat back', async () => {
    const { context, listRows } = createMemoryDatabase();
    const courseId = await context.db.insert('courses', {
      slug: 'webgpu-compute',
      ownerId: owner,
      topic: 'WebGPU compute',
      kind: 'concept',
      status: 'ready'
    });
    await context.db.insert('courseModules', { courseId, n: 1, status: 'ready', outline: {} });
    await context.db.insert('courseEdits', {
      courseId,
      moduleId: 'm1',
      tool: 'add_example',
      reason: 'You asked for an example.',
      createdAt: 1,
      status: 'saved',
      packHash: 'hash'
    });
    assert.equal(await adoptOwnerCourses(context, owner), 1);
    const [chat] = listRows('chats') as Doc<'chats'>[];
    if (!chat) throw new Error('Adopted chat missing');

    await removeChat(context, chat, undefined);

    assert.deepEqual(listRows('courses'), []);
    assert.deepEqual(listRows('courseModules'), []);
    assert.deepEqual(listRows('courseEdits'), []);
    assert.equal(await adoptOwnerCourses(context, owner), 0);
    assert.deepEqual(listRows('chats'), []);
  });

  it('deletes the uploaded PDF and everything read from it', async () => {
    const { context, listRows, deletedStorageIds } = createMemoryDatabase();
    const courseId = await context.db.insert('courses', {
      slug: 'pump-manual',
      ownerId: owner,
      topic: 'Pump manual',
      kind: 'pdf',
      status: 'ready'
    });
    const storageID = (name: string) => name as Id<'_storage'>;
    await context.db.insert('pdfFiles', {
      ownerId: owner,
      courseId,
      title: 'Pump manual',
      filename: 'pump.pdf',
      textStorageId: storageID('text'),
      slices: [
        {
          storageId: storageID('slice'),
          firstPage: 1,
          lastPage: 5,
          attempts: 1,
          readingStorageId: storageID('reading')
        }
      ],
      createdAt: 1
    });
    await adoptOwnerCourses(context, owner);
    const [chat] = listRows('chats') as Doc<'chats'>[];

    await removeChat(context, chat, undefined);

    assert.deepEqual(listRows('pdfFiles'), []);
    assert.deepEqual([...deletedStorageIds].sort(), ['reading', 'slice', 'text']);
  });

  it('never deletes a course that belongs to someone else', async () => {
    const { context, listRows } = createMemoryDatabase();
    await context.db.insert('courses', {
      slug: 'shared-course',
      ownerId: stranger,
      topic: 'Shared',
      kind: 'concept',
      status: 'ready'
    });
    const chatId = await context.db.insert('chats', {
      ownerId: owner,
      title: 'Shared',
      courseId: 'shared-course',
      updatedAt: 1
    });
    await removeChat(context, await readChat(context, chatId), undefined);
    assert.equal(listRows('courses').length, 1);
  });
});
