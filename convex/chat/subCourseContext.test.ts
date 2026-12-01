import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createMemoryDatabase } from '../lib/memoryDatabase.fixture';
import {
  insertMastery,
  insertTextMessage,
  PARENT_ANCHOR,
  PARENT_LEARNER_COURSE_ID
} from '../lib/subCourseParent.fixture';
import { seedParentCourse } from '../lib/subCourseParent.fixture';
import { removeChat } from '../subCourseRows';
import { startSubCourse } from '../subCourses';
import { buildChatContext } from './context';
import { buildChatPrompt } from './model';
import { readTurnData } from './turnData';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';
import type { ChatPrompt } from './types';

const owner = 'user-owner';

const subCourseTopic = 'StopIteration and generator exits';

const pane = { courseId: PARENT_LEARNER_COURSE_ID, moduleId: 'writing-generators', sectionId: 'yield-suspends' };

async function readChat(context: MutationCtx, chatId: Id<'chats'>): Promise<Doc<'chats'>> {
  const chat = await context.db.get(chatId);
  if (!chat) throw new Error(`Missing chat ${chatId}`);
  return chat;
}

async function buildPrompt(context: MutationCtx, chatId: Id<'chats'>, withPane = true): Promise<ChatPrompt> {
  const turnData = await readTurnData(context, await readChat(context, chatId), withPane ? pane : undefined);
  return buildChatPrompt(buildChatContext({ ...turnData, images: [] }));
}

async function startChild(context: MutationCtx, parentChatId: Id<'chats'>, topic = subCourseTopic) {
  const outcome = await startSubCourse(context, owner, {
    parentChatId,
    topic,
    goal: 'see what a for loop does when a generator returns',
    anchor: PARENT_ANCHOR
  });
  if (outcome.kind !== 'started') throw new Error(`Expected a started sub-course, got ${outcome.kind}`);
  return outcome.chatId;
}

function listPromptLines(prompt: ChatPrompt): string[] {
  return [...prompt.instructions, ...prompt.messages].flatMap((message) => [
    `--- ${message.role} ${JSON.stringify(message.providerOptions ?? null)}`,
    ...(typeof message.content === 'string' ? message.content : JSON.stringify(message.content)).split('\n')
  ]);
}

function listAddedLines(before: string[], after: string[]): string[] {
  const firstDifference = before.findIndex((line, index) => after[index] !== line);
  const start = firstDifference === -1 ? before.length : firstDifference;
  const added = after.length - before.length;
  assert.deepEqual(after.slice(0, start), before.slice(0, start));
  assert.deepEqual(after.slice(start + added), before.slice(start));
  return after.slice(start, start + added);
}

async function studySubCourse(context: MutationCtx, childChatId: Id<'chats'>) {
  await insertTextMessage(context, childChatId, 'user', 'why does the loop stop quietly?', 100);
  await insertTextMessage(context, childChatId, 'assistant', 'The loop catches StopIteration for you.', 101);
  await context.db.insert('courses', {
    slug: 'stopiteration-and-generator-exits',
    ownerId: owner,
    topic: subCourseTopic,
    kind: 'concept',
    status: 'writing',
    parentCourseId: 'python-generators'
  });
  await context.db.patch(childChatId, { courseId: 'stopiteration-and-generator-exits' });
  await insertMastery(context, owner, 'g-stopiteration-and-generator-exits', 'generator-return');
  await context.db.insert('quizAttempts', {
    chatId: childChatId,
    courseId: 'g-stopiteration-and-generator-exits',
    moduleId: 'generator-return',
    answers: [],
    scoreByConcept: {},
    completedAt: 102
  });
}

async function seedStudiedParent(context: MutationCtx) {
  const { chatId } = await seedParentCourse(context, owner);
  await insertTextMessage(context, chatId, 'user', 'what does yield do?', 10);
  await insertTextMessage(context, chatId, 'assistant', 'It hands back one value and pauses the function.', 11);
  await insertMastery(context, owner, PARENT_LEARNER_COURSE_ID, 'iterator');
  return chatId;
}

describe('the parent chat model input', () => {
  it('gains exactly one line per started sub-course and is otherwise byte-identical', async () => {
    const { context } = createMemoryDatabase();
    const parentChatId = await seedStudiedParent(context);
    const before = listPromptLines(await buildPrompt(context, parentChatId));

    const childChatId = await startChild(context, parentChatId);
    await studySubCourse(context, childChatId);
    const afterOne = listPromptLines(await buildPrompt(context, parentChatId));
    assert.deepEqual(listAddedLines(before, afterOne), [`Sub-course started: ${subCourseTopic}`]);

    await startChild(context, childChatId, 'Generator send and throw');
    const afterTwo = listPromptLines(await buildPrompt(context, parentChatId));
    assert.deepEqual(listAddedLines(afterOne, afterTwo), ['Sub-course started: Generator send and throw']);
  });

  it('keeps the sub-course lines in start order while the sub-courses are studied', async () => {
    const { context } = createMemoryDatabase();
    const parentChatId = await seedStudiedParent(context);
    const firstChatId = await startChild(context, parentChatId, 'First deep dive');
    await startChild(context, parentChatId, 'Second deep dive');
    const before = listPromptLines(await buildPrompt(context, parentChatId));
    await context.db.patch(firstChatId, { updatedAt: 9_999 });
    assert.deepEqual(listPromptLines(await buildPrompt(context, parentChatId)), before);
    const subCourseLines = before.filter((line) => line.startsWith('Sub-course started:'));
    assert.deepEqual(subCourseLines, ['Sub-course started: First deep dive', 'Sub-course started: Second deep dive']);
  });

  it('keeps the cached system message unchanged when a sub-course starts', async () => {
    const { context } = createMemoryDatabase();
    const parentChatId = await seedStudiedParent(context);
    const before = await buildPrompt(context, parentChatId);
    await startChild(context, parentChatId);
    const after = await buildPrompt(context, parentChatId);
    assert.deepEqual(after.instructions, before.instructions);
  });
});

describe('the sub-course chat model input', () => {
  it('puts the parent brief, then the anchor, before its own course layers', async () => {
    const { context } = createMemoryDatabase();
    const parentChatId = await seedStudiedParent(context);
    const childChatId = await startChild(context, parentChatId);
    const built = buildChatContext({
      ...(await readTurnData(context, await readChat(context, childChatId), undefined)),
      images: []
    });
    const parentAt = built.brief.indexOf('<parent-course>');
    const anchorAt = built.brief.indexOf('<sub-course-anchor>');
    const requestAt = built.brief.indexOf('<course-request>');
    assert.ok(parentAt === 0 && parentAt < anchorAt && anchorAt < requestAt, built.brief);
    assert.match(built.brief, /Parent course: Python generators, Deeply/);
    assert.match(
      built.brief,
      /Concepts the parent has taught so far \(modules 1 to 1\):\n- iterable \(module 1\)\n- iterator \(module 1\)/
    );
    assert.match(built.brief, /Parent glossary, terms the person already met:\n- iterable \(module 1\): /);
    assert.doesNotMatch(built.brief, /generator function \(module 2\)/);
    assert.match(
      built.brief,
      /started this sub-course from module 1, "The iterator protocol", section "[^"]+" of the parent course\./
    );
    assert.match(built.brief, /They selected: "The iterator raises StopIteration when the stream runs out\."/);
    assert.match(built.brief, /Why they went deeper: see what a for loop does when a generator returns/);
    assert.deepEqual(
      built.parts.slice(0, 3).map((part) => part.name),
      ['parent', 'anchor', 'request']
    );
  });

  it('shows mastery on both the parent and the sub-course concepts', async () => {
    const { context } = createMemoryDatabase();
    const parentChatId = await seedStudiedParent(context);
    const childChatId = await startChild(context, parentChatId);
    await studySubCourse(context, childChatId);
    const turnData = await readTurnData(context, await readChat(context, childChatId), undefined);
    const built = buildChatContext({ ...turnData, images: [] });
    assert.match(built.situation, /Parent course concepts:\n- iterable: untested\n- iterator: passed \(2 of 2 right\)/);
    assert.deepEqual(
      turnData.mastery.map((state) => state.conceptId),
      ['generator-return']
    );
  });

  it('keeps the parent brief when the parent chat was deleted and the sub-course moved to the top', async () => {
    const { context } = createMemoryDatabase();
    const parentChatId = await seedStudiedParent(context);
    const childChatId = await startChild(context, parentChatId);
    const removed = await removeChat(context, await readChat(context, parentChatId), 'moveToTop');
    assert.equal(removed.kind, 'removed');
    const turnData = await readTurnData(context, await readChat(context, childChatId), undefined);
    assert.equal(turnData.parent?.course.chatId, null);
    const built = buildChatContext({ ...turnData, images: [] });
    assert.match(built.brief, /Parent course: Python generators, Deeply/);
    assert.match(built.brief, /<sub-course-anchor>/);
  });

  it('names a built-in parent it has no text for and leans on the anchor', async () => {
    const { context } = createMemoryDatabase();
    const parentChatId = await context.db.insert('chats', {
      ownerId: owner,
      title: 'How Convex works',
      courseId: 'convex',
      updatedAt: 1
    });
    const childChatId = await startChild(context, parentChatId, 'The sync protocol in depth');
    const turnData = await readTurnData(context, await readChat(context, childChatId), undefined);
    const built = buildChatContext({ ...turnData, images: [] });
    assert.match(built.brief, /Parent course: How Convex works\n\nThe parent course's text is not available here/);
    assert.match(
      built.brief,
      /started this sub-course from module iterator-protocol, section running-out of the parent/
    );
    assert.deepEqual(turnData.parent?.course.knownTerms, []);
  });

  it('leaves a chat that is not a sub-course without parent layers', async () => {
    const { context } = createMemoryDatabase();
    const parentChatId = await seedStudiedParent(context);
    const built = buildChatContext({
      ...(await readTurnData(context, await readChat(context, parentChatId), pane)),
      images: []
    });
    assert.ok(built.brief.startsWith('<course-brief>'));
    assert.doesNotMatch(built.situation, /Parent course concepts/);
  });
});
