import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { quizPlacementExamples } from './checks/quizPlacement/examples';
import { moveCheckAnswers } from './coursePackEdits';
import { listBlockMoves } from './lib/checkIdMoves';
import { passwordsToKeysModule } from './lib/fixtures/secretStorageModules';
import { createMemoryDatabase } from './lib/memoryDatabase.fixture';

import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx } from './_generated/server';
import type { AnswerMoveCounts } from './lib/types';

type Handler = (context: MutationCtx, input: Record<string, unknown>) => Promise<AnswerMoveCounts>;

const runMove = (moveCheckAnswers as unknown as { _handler: Handler })._handler;

const learnerCourseId = 'g-secret-storage';

const closingPath = (index: number) => `passwords-to-keys/check-yourself/${index}`;

async function seedStudy(context: MutationCtx): Promise<Id<'courses'>> {
  const courseId = await context.db.insert('courses', {
    slug: 'secret-storage',
    ownerId: 'user-owner',
    topic: 'Secret storage',
    kind: 'concept',
    status: 'ready'
  });
  const answer = { userId: 'user-owner', moduleId: 'passwords-to-keys', choice: 0, isCorrect: true };
  await context.db.insert('quickCheckAnswers', {
    ...answer,
    courseId: learnerCourseId,
    checkId: `check:${closingPath(0)}`,
    updatedAt: 5
  });
  await context.db.insert('quickCheckAnswers', {
    ...answer,
    courseId: learnerCourseId,
    checkId: `check:${closingPath(1)}`,
    updatedAt: 5
  });
  await context.db.insert('quickCheckAnswers', {
    ...answer,
    courseId: learnerCourseId,
    checkId: 'check:passwords-to-keys/slow-on-purpose/2',
    choice: 1,
    updatedAt: 2
  });
  await context.db.insert('quickCheckAnswers', {
    ...answer,
    courseId: 'g-other-course',
    checkId: `check:${closingPath(0)}`,
    updatedAt: 5
  });
  await context.db.insert('conceptActivity', {
    deviceId: 'device-1',
    userId: 'user-owner',
    courseId: learnerCourseId,
    moduleId: 'passwords-to-keys',
    conceptId: 'key-derivation',
    subjectId: `explainback:${closingPath(2)}`,
    detail: { kind: 'explainBack', text: 'A password can be guessed.', status: 'pending grading' },
    updatedAt: 5
  });
  const chatId = await context.db.insert('chats', { ownerId: 'user-owner', title: 'Secret storage', updatedAt: 1 });
  await context.db.insert('quizAttempts', {
    chatId,
    courseId: learnerCourseId,
    moduleId: 'passwords-to-keys',
    answers: [{ questionId: closingPath(1), conceptId: 'key-derivation', choice: 0, isCorrect: true }],
    scoreByConcept: { 'key-derivation': { correct: 1, total: 1 } },
    completedAt: 5
  });
  return courseId;
}

const moveInput = (courseId: Id<'courses'>, shouldWrite: boolean) => ({
  courseId,
  previousPack: quizPlacementExamples.checksBunchedAtEnd,
  nextPack: passwordsToKeysModule,
  shouldWrite
});

describe('listBlockMoves', () => {
  it('maps each block of the closing section to where it sits inline', () => {
    assert.deepEqual(
      [...listBlockMoves(quizPlacementExamples.checksBunchedAtEnd, passwordsToKeysModule)],
      [
        [closingPath(0), 'passwords-to-keys/slow-on-purpose/2'],
        [closingPath(1), 'passwords-to-keys/one-secret-many-keys/2'],
        [closingPath(2), 'passwords-to-keys/one-secret-many-keys/3']
      ]
    );
  });

  it('maps nothing when the packs place their checks the same way', () => {
    assert.equal(listBlockMoves(passwordsToKeysModule, passwordsToKeysModule).size, 0);
  });
});

describe('moveCheckAnswers', () => {
  it('counts the rows it would move in a dry run and changes nothing', async () => {
    const { context, listRows } = createMemoryDatabase();
    const courseId = await seedStudy(context);
    const before = JSON.stringify(['quickCheckAnswers', 'conceptActivity', 'quizAttempts'].map(listRows));
    const counts = await runMove(context, moveInput(courseId, false));
    assert.deepEqual(counts, { quickCheckAnswers: 2, conceptActivity: 1, quizAttempts: 1, duplicatesRemoved: 1 });
    assert.equal(JSON.stringify(['quickCheckAnswers', 'conceptActivity', 'quizAttempts'].map(listRows)), before);
  });

  it('moves saved answers of that course to the inline ids, keeping the newer of two answers', async () => {
    const { context, listRows } = createMemoryDatabase();
    const courseId = await seedStudy(context);
    await runMove(context, moveInput(courseId, true));
    const answers = (listRows('quickCheckAnswers') as Doc<'quickCheckAnswers'>[])
      .map((row) => [row.courseId, row.checkId, row.choice])
      .sort();
    assert.deepEqual(answers, [
      ['g-other-course', `check:${closingPath(0)}`, 0],
      [learnerCourseId, 'check:passwords-to-keys/one-secret-many-keys/2', 0],
      [learnerCourseId, 'check:passwords-to-keys/slow-on-purpose/2', 0]
    ]);
    const [activity] = listRows('conceptActivity') as Doc<'conceptActivity'>[];
    assert.equal(activity.subjectId, 'explainback:passwords-to-keys/one-secret-many-keys/3');
    const [attempt] = listRows('quizAttempts') as Doc<'quizAttempts'>[];
    assert.equal(attempt.answers[0].questionId, 'passwords-to-keys/one-secret-many-keys/2');
  });

  it('moves nothing the second time', async () => {
    const { context } = createMemoryDatabase();
    const courseId = await seedStudy(context);
    await runMove(context, moveInput(courseId, true));
    assert.deepEqual(await runMove(context, moveInput(courseId, true)), {
      quickCheckAnswers: 0,
      conceptActivity: 0,
      quizAttempts: 0,
      duplicatesRemoved: 0
    });
  });

  it('refuses two packs of different modules', async () => {
    const { context } = createMemoryDatabase();
    const courseId = await seedStudy(context);
    await assert.rejects(
      runMove(context, { ...moveInput(courseId, false), nextPack: { ...passwordsToKeysModule, id: 'other-module' } }),
      /different modules/
    );
  });
});
