import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readChatCourseState } from './chatCourses';
import { CHECK_REGISTRY } from './checks/registry';
import { runChecks } from './checks/runner';
import { createMemoryDatabase } from './lib/memoryDatabase.fixture';
import { RETIRED_COURSES } from './lib/retiredCourses/index';
import { convexCourse } from './lib/retiredCourses/convex/index';
import { crdtsCourse } from './lib/retiredCourses/crdts/index';
import { listGlossaryTerms } from './mcp/moduleBrief';
import { convertRetiredCourses } from './retiredCourseRows';
import { readCourseEditScope } from './chat/courseEditTools';
import { readTurnData } from './chat/turnData';
import { removeChat } from './subCourseRows';
import { startSubCourse } from './subCourses';

import type { Doc } from './_generated/dataModel';
import type { MutationCtx } from './_generated/server';
import type { CourseLearner } from './lib/types';

const learner: CourseLearner = { ownerId: 'user-learner', deviceId: 'device-learner' };

const stranger = 'user-stranger';

const TABLES = [
  'chats',
  'courses',
  'courseRequests',
  'courseBuilds',
  'courseModules',
  'progress',
  'mastery',
  'conceptActivity',
  'quickCheckAnswers',
  'asks',
  'quizAttempts'
];

const card = {
  cardId: 1,
  stability: 1,
  stabilityFast: 1,
  difficulty: 5,
  state: 1,
  scheduleStatus: 'learning',
  dueAt: 1,
  lastReviewAt: null,
  reps: 1,
  lapses: 0,
  scheduledDays: 0,
  learningStep: 0
} as Doc<'mastery'>['card'];

function insertChat(context: MutationCtx, courseId: string, ownerId = learner.ownerId) {
  return context.db.insert('chats', { ownerId, title: 'CRDTs, Deeply', courseId, updatedAt: 1 });
}

function insertMastery(context: MutationCtx, courseId: string, fields: Partial<Doc<'mastery'>> = {}) {
  return context.db.insert('mastery', {
    deviceId: learner.deviceId,
    userId: learner.ownerId,
    courseId,
    conceptId: 'replica-divergence',
    attempts: 2,
    correct: 1,
    lastResult: 'pass',
    card,
    updatedAt: 1,
    ...fields
  });
}

function insertAnswer(context: MutationCtx, courseId: string, checkId: string, choice: number) {
  return context.db.insert('quickCheckAnswers', {
    userId: learner.ownerId,
    courseId,
    moduleId: checkId.split(':')[1]?.split('/')[0] ?? '',
    checkId,
    choice,
    isCorrect: choice === 1,
    updatedAt: 1
  });
}

async function seedCrdtsStudy(context: MutationCtx) {
  const chatId = await insertChat(context, 'crdts');
  await context.db.insert('chatMessages', {
    chatId,
    role: 'user',
    parts: [{ type: 'text', text: 'What does strong eventual consistency add?' }],
    createdAt: 2
  });
  await context.db.insert('progress', {
    deviceId: learner.deviceId,
    userId: learner.ownerId,
    done: { 'crdts:why-sync': true, 'g-other-course:m1': true },
    challenges: { 'crdts:c1': true },
    updatedAt: 1
  });
  await insertMastery(context, 'crdts');
  await context.db.insert('conceptActivity', {
    deviceId: learner.deviceId,
    userId: learner.ownerId,
    courseId: 'crdts',
    moduleId: 'why-sync',
    conceptId: 'replica-divergence',
    subjectId: 'check:why-sync/check-yourself/0',
    detail: { kind: 'quizAnswer', choice: 1, isCorrect: true },
    updatedAt: 1
  });
  await insertAnswer(context, 'crdts', 'check:why-sync/check-yourself/0', 1);
  await context.db.insert('asks', {
    userId: learner.ownerId,
    courseId: 'crdts',
    moduleId: 'why-sync',
    sectionId: 'replicas',
    quote: 'each holds a replica',
    question: 'Is a cache a replica?',
    answer: 'Yes.',
    conceptIds: ['replica-divergence'],
    status: 'answered',
    updatedAt: 1
  });
  await context.db.insert('quizAttempts', {
    chatId,
    courseId: 'crdts',
    moduleId: 'why-sync',
    answers: [],
    scoreByConcept: {},
    completedAt: 1
  });
  return chatId;
}

function snapshot(listRows: (table: string) => unknown[]) {
  return JSON.stringify(TABLES.map((table) => listRows(table)));
}

function readOnly<Row>(rows: Row[]): Row {
  assert.equal(rows.length, 1);
  return rows[0];
}

describe('converting a retired course for one learner', () => {
  it('turns a studied course into an owned course and moves every row keyed by the old id', async () => {
    const { context, listRows } = createMemoryDatabase();
    const chatId = await seedCrdtsStudy(context);

    const [converted] = await convertRetiredCourses(context, learner, [crdtsCourse]);

    const course = readOnly(listRows('courses')) as Doc<'courses'>;
    assert.equal(course.ownerId, learner.ownerId);
    assert.equal(course.status, 'ready');
    assert.equal(course.retiredCourseId, 'crdts');
    assert.notEqual(course.slug, 'crdts');
    assert.equal((course.meta as { id: string }).id, course.slug);
    assert.equal((course.meta as { title: string }).title, 'CRDTs, Deeply');
    const modules = listRows('courseModules') as Doc<'courseModules'>[];
    assert.deepEqual(
      modules.map((courseModule) => [courseModule.n, courseModule.status, (courseModule.pack as { id: string }).id]),
      crdtsCourse.pack.modules.map((pack, index) => [index + 1, 'ready', pack.id])
    );
    const request = readOnly(listRows('courseRequests')) as Doc<'courseRequests'>;
    assert.equal(request.status, 'published');
    assert.equal(request.courseId, course._id);
    assert.equal(request.chatId, chatId);
    const build = readOnly(listRows('courseBuilds')) as Doc<'courseBuilds'>;
    assert.equal(build.requestId, request._id);
    assert.deepEqual(build.map, crdtsCourse.map);

    const learnerCourseId = `g-${course.slug}`;
    assert.deepEqual(converted, { retiredCourseId: 'crdts', learnerCourseId, slug: course.slug, chatId });
    const chat = readOnly(listRows('chats')) as Doc<'chats'>;
    assert.equal(chat.courseId, course.slug);
    assert.equal(chat.requestId, request._id);
    assert.equal(listRows('chatMessages').length, 1);
    const progress = readOnly(listRows('progress')) as Doc<'progress'>;
    assert.deepEqual(progress.done, { [`${learnerCourseId}:why-sync`]: true, 'g-other-course:m1': true });
    assert.deepEqual(progress.challenges, { [`${learnerCourseId}:c1`]: true });
    for (const table of ['mastery', 'conceptActivity', 'quickCheckAnswers', 'asks', 'quizAttempts'])
      assert.deepEqual(
        listRows(table).map((row) => row.courseId),
        [learnerCourseId],
        table
      );
    const answer = readOnly(listRows('quickCheckAnswers')) as Doc<'quickCheckAnswers'>;
    assert.equal(answer.checkId, 'check:why-sync/models/3');
    assert.equal(answer.choice, 1);
  });

  it('shows the converted chat as a ready course with the learner progress', async () => {
    const { context } = createMemoryDatabase();
    const chatId = await seedCrdtsStudy(context);
    await convertRetiredCourses(context, learner, [crdtsCourse]);
    const chat = await context.db.get(chatId);
    if (!chat) throw new Error('Chat missing');
    const state = await readChatCourseState(context, chat);
    assert.equal(state?.kind, 'generated');
    assert.deepEqual(state?.status, { kind: 'ready' });
    assert.equal(state?.modules?.total, 8);
    assert.equal(state?.conceptsPassed, 1);
  });

  it('changes nothing when it runs a second time', async () => {
    const { context, listRows } = createMemoryDatabase();
    await seedCrdtsStudy(context);
    const first = await convertRetiredCourses(context, learner, RETIRED_COURSES);
    const before = snapshot(listRows);
    const second = await convertRetiredCourses(context, learner, RETIRED_COURSES);
    assert.equal(snapshot(listRows), before);
    assert.deepEqual(second, first);
  });

  it('gives a learner who never used a retired course nothing', async () => {
    const { context, listRows } = createMemoryDatabase();
    await context.db.insert('progress', {
      deviceId: learner.deviceId,
      userId: learner.ownerId,
      done: { 'g-postgres-indexes:m1': true },
      challenges: {},
      updatedAt: 1
    });
    await insertChat(context, 'postgres-indexes');
    const before = snapshot(listRows);
    assert.deepEqual(await convertRetiredCourses(context, learner, RETIRED_COURSES), []);
    assert.equal(snapshot(listRows), before);
  });

  it('converts a course studied without a chat and opens a chat for it', async () => {
    const { context, listRows } = createMemoryDatabase();
    await context.db.insert('progress', {
      deviceId: learner.deviceId,
      done: { 'mental-model': true, 'convex:functions': true },
      challenges: { 'mm-1': true },
      updatedAt: 1
    });

    const [converted] = await convertRetiredCourses(context, learner, RETIRED_COURSES);

    assert.equal(converted.retiredCourseId, 'convex');
    const chat = readOnly(listRows('chats')) as Doc<'chats'>;
    assert.equal(chat._id, converted.chatId);
    assert.equal(chat.courseId, converted.slug);
    assert.equal(chat.title, 'Convex, Deeply');
    const progress = readOnly(listRows('progress')) as Doc<'progress'>;
    assert.deepEqual(progress.done, {
      [`${converted.learnerCourseId}:mental-model`]: true,
      [`${converted.learnerCourseId}:functions`]: true
    });
    assert.deepEqual(progress.challenges, { [`${converted.learnerCourseId}:mm-1`]: true });
  });

  it('moves quick check answers of the written course to the ids where those checks now sit', async () => {
    const { context, listRows } = createMemoryDatabase();
    await insertAnswer(context, 'convex', 'check:mental-model/1ie4k4c', 1);
    await insertAnswer(context, 'convex', 'check:mental-model/mpc3en', 0);

    await convertRetiredCourses(context, learner, [convexCourse]);

    const answers = listRows('quickCheckAnswers') as Doc<'quickCheckAnswers'>[];
    assert.deepEqual(answers.map((answer) => [answer.checkId, answer.choice]).sort(), [
      ['check:mental-model/dev-loop/2', 0],
      ['check:mental-model/feature-map/2', 1]
    ]);
  });

  it('counts answers given before the course had concepts toward the concepts of the converted course', async () => {
    const { context, listRows } = createMemoryDatabase();
    await insertAnswer(context, 'convex', 'check:mental-model/1ie4k4c', 1);
    await insertAnswer(context, 'convex', 'check:mental-model/mpc3en', 0);

    const [converted] = await convertRetiredCourses(context, learner, [convexCourse]);
    await convertRetiredCourses(context, learner, [convexCourse]);

    const activity = listRows('conceptActivity') as Doc<'conceptActivity'>[];
    assert.deepEqual(activity.map((row) => [row.subjectId, row.courseId, row.detail]).sort(), [
      ['check:mental-model/dev-loop/2', converted.learnerCourseId, { kind: 'quizAnswer', choice: 0, isCorrect: false }],
      [
        'check:mental-model/feature-map/2',
        converted.learnerCourseId,
        { kind: 'quizAnswer', choice: 1, isCorrect: true }
      ]
    ]);
    const mastery = readOnly(listRows('mastery')) as Doc<'mastery'>;
    assert.deepEqual(
      [mastery.courseId, mastery.conceptId, mastery.attempts, mastery.correct],
      [converted.learnerCourseId, 'reactive-query', 2, 1]
    );
  });

  it('keeps the answer given on the converted course when an old one arrives later', async () => {
    const { context, listRows } = createMemoryDatabase();
    await seedCrdtsStudy(context);
    const [converted] = await convertRetiredCourses(context, learner, [crdtsCourse]);
    await insertAnswer(context, 'crdts', 'check:why-sync/check-yourself/0', 3);

    await convertRetiredCourses(context, learner, [crdtsCourse]);

    const answer = readOnly(listRows('quickCheckAnswers')) as Doc<'quickCheckAnswers'>;
    assert.equal(answer.courseId, converted.learnerCourseId);
    assert.equal(answer.choice, 1);
  });

  it('leaves another account on the same device alone', async () => {
    const { context, listRows } = createMemoryDatabase();
    await insertMastery(context, 'crdts', { userId: stranger });
    await insertChat(context, 'crdts', stranger);
    assert.deepEqual(await convertRetiredCourses(context, learner, RETIRED_COURSES), []);
    assert.equal((readOnly(listRows('mastery')) as Doc<'mastery'>).courseId, 'crdts');
    assert.equal(listRows('courses').length, 0);
  });

  it('leaves alone a chat on the learner own course that happens to use the old id as its slug', async () => {
    const { context, listRows } = createMemoryDatabase();
    await context.db.insert('courses', {
      slug: 'crdts',
      ownerId: learner.ownerId,
      topic: 'CRDTs',
      kind: 'concept',
      status: 'ready'
    });
    const chatId = await insertChat(context, 'crdts');
    assert.deepEqual(await convertRetiredCourses(context, learner, RETIRED_COURSES), []);
    assert.equal((await context.db.get(chatId))?.courseId, 'crdts');
    assert.equal(listRows('courses').length, 1);
  });

  it('points sub-courses started from the old course at the converted one', async () => {
    const { context } = createMemoryDatabase();
    const parentChatId = await seedCrdtsStudy(context);
    const subCourseId = await context.db.insert('courses', {
      slug: 'fugue-text-merging',
      ownerId: learner.ownerId,
      topic: 'Fugue text merging',
      kind: 'concept',
      status: 'ready',
      parentCourseId: 'crdts'
    });
    const subCourseRequestId = await context.db.insert('courseRequests', {
      ownerId: learner.ownerId,
      topic: 'Fugue text merging',
      status: 'published',
      stepsDone: [],
      origin: 'chat',
      courseId: subCourseId,
      parent: { courseId: 'crdts', chatId: parentChatId, anchor: { moduleId: 'sequences' } },
      updatedAt: 1
    });

    const [converted] = await convertRetiredCourses(context, learner, [crdtsCourse]);

    assert.equal((await context.db.get(subCourseId))?.parentCourseId, converted.slug);
    assert.equal((await context.db.get(subCourseRequestId))?.parent?.courseId, converted.slug);
  });
});

describe('a converted course after conversion', () => {
  it('converts a sub-course started from a built-in chat to point at the new slug', async () => {
    const { context } = createMemoryDatabase();
    const parentChatId = await seedCrdtsStudy(context);
    const started = await startSubCourse(context, learner.ownerId, {
      parentChatId,
      topic: 'Fugue text merging',
      goal: 'see how Fugue avoids interleaving',
      anchor: { moduleId: 'sequences' }
    });
    if (started.kind !== 'started') throw new Error(`Expected a started sub-course, got ${started.kind}`);
    assert.equal((await context.db.get(started.requestId))?.parent?.courseId, 'crdts');

    const [converted] = await convertRetiredCourses(context, learner, [crdtsCourse]);

    const request = await context.db.get(started.requestId);
    assert.equal(request?.parent?.courseId, converted.slug);
    assert.equal(request?.parent?.chatId, parentChatId);
    assert.equal((await context.db.get(started.chatId))?.parentChatId, parentChatId);
  });

  it('offers the chat edit tools on a converted module', async () => {
    const { context } = createMemoryDatabase();
    const chatId = await seedCrdtsStudy(context);
    const [converted] = await convertRetiredCourses(context, learner, [crdtsCourse]);
    const chat = await context.db.get(chatId);
    if (!chat) throw new Error('Chat missing');
    const pane = { courseId: converted.learnerCourseId, moduleId: 'why-sync', sectionId: 'replicas' };
    const turnData = await readTurnData(context, chat, pane);
    assert.deepEqual(readCourseEditScope(turnData), {
      learnerCourseId: converted.learnerCourseId,
      moduleId: 'why-sync',
      sectionId: 'replicas'
    });
  });

  it('is deleted with its chat like any owned course, and sign-in does not bring it back', async () => {
    const { context, listRows } = createMemoryDatabase();
    const chatId = await seedCrdtsStudy(context);
    const [converted] = await convertRetiredCourses(context, learner, [crdtsCourse]);
    const chat = await context.db.get(chatId);
    if (!chat) throw new Error('Chat missing');

    const outcome = await removeChat(context, chat, undefined);

    assert.equal(outcome.kind, 'removed');
    if (outcome.kind === 'removed') assert.deepEqual(outcome.removedCourseIds, [converted.learnerCourseId]);
    for (const table of ['chats', 'courses', 'courseRequests', 'courseBuilds', 'courseModules'])
      assert.deepEqual(listRows(table), [], table);
    for (const table of ['mastery', 'conceptActivity', 'quickCheckAnswers', 'asks'])
      assert.deepEqual(listRows(table), [], table);
    const progress = readOnly(listRows('progress')) as Doc<'progress'>;
    assert.deepEqual(progress.done, { 'g-other-course:m1': true });
    assert.deepEqual(await convertRetiredCourses(context, learner, RETIRED_COURSES), []);
    assert.deepEqual(listRows('courses'), []);
  });
});

const CHECKS_OLDER_THAN_CODE_LOGIC = CHECK_REGISTRY.filter(({ check }) => check.checkId !== 'code-logic');

describe('the retired course packs', () => {
  for (const retiredCourse of RETIRED_COURSES)
    it(`pass every code-stage course check older than code logic: ${retiredCourse.id}`, async () => {
      const modules = retiredCourse.pack.modules;
      for (const [index, pack] of modules.entries()) {
        const earlier = modules.slice(0, index).map((earlierPack) => ({
          plan: retiredCourse.map.modules.find((plan) => plan.id === earlierPack.id) ?? retiredCourse.map.modules[0],
          pack: earlierPack
        }));
        const run = await runChecks(
          {
            pack,
            map: retiredCourse.map,
            termsTaughtEarlier: listGlossaryTerms(earlier),
            codeRunsInBrowserRuntime: []
          },
          { registry: CHECKS_OLDER_THAN_CODE_LOGIC, stages: ['code'] }
        );
        const failed = run.results.filter((checkResult) => !checkResult.pass && checkResult.mode === 'on');
        assert.deepEqual(
          failed.map((checkResult) => [checkResult.checkId, checkResult.problems]),
          [],
          `module ${pack.id}`
        );
      }
    });
});
