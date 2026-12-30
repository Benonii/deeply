import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createMemoryDatabase } from './lib/memoryDatabase.fixture';
import { findActivity, listCourseLearning, saveConceptActivity, updateMastery } from './mastery';
import { findProgress } from './progress';

import type { MutationCtx } from './_generated/server';
import type { ConceptActivityRecord } from './lib/types';

const deviceId = 'shared-browser';
const courseId = 'secret-storage';
const first = { deviceId, userId: 'first' };
const second = { deviceId, userId: 'second' };
const visitor = { deviceId };

const writtenAnswer = (text: string): ConceptActivityRecord => ({
  courseId,
  moduleId: 'module-one',
  conceptId: 'keys',
  subjectId: 'explain-keys',
  detail: { kind: 'explainBack', text }
});

const createContext = () => createMemoryDatabase().context as unknown as MutationCtx;

const saveProgressRow = (context: MutationCtx, userId?: string) =>
  context.db.insert('progress', {
    deviceId,
    ...(userId ? { userId } : {}),
    done: { [`${courseId}:${userId ?? 'visitor'}`]: true },
    challenges: {},
    updatedAt: 1
  });

describe('progress on a shared browser', () => {
  it('finds nothing for a visitor when two accounts used the browser', async () => {
    const context = createContext();
    await saveProgressRow(context, 'first');
    await saveProgressRow(context, 'second');
    assert.equal(await findProgress(context, deviceId, undefined), null);
  });

  it("never gives a new account another account's row", async () => {
    const context = createContext();
    await saveProgressRow(context, 'first');
    assert.equal(await findProgress(context, deviceId, 'second'), null);
  });

  it('gives a new account the row a visitor left', async () => {
    const context = createContext();
    const rowId = await saveProgressRow(context);
    assert.equal((await findProgress(context, deviceId, 'second'))?._id, rowId);
  });
});

describe('answers on a shared browser', () => {
  it('keeps written answers and results with the account that made them', async () => {
    const context = createContext();
    await saveConceptActivity(context, first, writtenAnswer('first answer'));
    await updateMastery(context, first, { courseId, conceptId: 'keys' }, true, 1);

    for (const learner of [second, visitor]) {
      assert.deepEqual(await listCourseLearning(context, learner, courseId), { concepts: [], activity: [] });
      assert.equal(await findActivity(context, learner, courseId, 'explain-keys'), null);
    }
    await saveConceptActivity(context, second, writtenAnswer('second answer'));
    await updateMastery(context, second, { courseId, conceptId: 'keys' }, false, 2);

    const mine = await listCourseLearning(context, first, courseId);
    assert.deepEqual(
      mine.activity.map((row) => row.detail.kind === 'explainBack' && row.detail.text),
      ['first answer']
    );
    assert.deepEqual(
      mine.concepts.map((row) => [row.attempts, row.lastResult]),
      [[1, 'pass']]
    );
  });
});
