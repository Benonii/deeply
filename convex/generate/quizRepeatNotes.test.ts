import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { quizRepeatsExamples } from '../checks/quizRepeats/examples';
import { leaveOutModuleRepeats, listModuleRepeatNotes, readFinishedModules } from './quizRepeatNotes';

import type { Id } from '../_generated/dataModel';
import type { ActionCtx } from '../_generated/server';

const { cannotLoseRepeat, noQuizList, otherModuleQuiz, passing, repeatsOwnCheck } = quizRepeatsExamples;

describe('the repeat check in the server writer', () => {
  it('asks for a new question while tries are left', () => {
    assert.match(listModuleRepeatNotes(repeatsOwnCheck, [], false).join(), /Quiz question 3 repeats quick check 1/);
    assert.deepEqual(listModuleRepeatNotes(passing, [], false), []);
  });

  it('accepts the last try when the module works without the repeated question', () => {
    assert.deepEqual(listModuleRepeatNotes(repeatsOwnCheck, [], true), []);
    assert.deepEqual(leaveOutModuleRepeats(repeatsOwnCheck, []).pack, passing);
  });

  it('fails the last try when too few questions would be left', () => {
    assert.equal(listModuleRepeatNotes(cannotLoseRepeat, [], true).length, 1);
    assert.throws(() => leaveOutModuleRepeats(noQuizList, [otherModuleQuiz]), /Quick check 1 repeats quiz question 1/);
  });
  it('compares with the finished modules it can read, and skips one it cannot', async () => {
    const courseModules = [
      { n: 1, status: 'ready', pack: passing },
      { n: 2, status: 'ready', pack: { id: 'stored-long-ago' } },
      { n: 3, status: 'writing' },
      { n: 4, status: 'ready', pack: otherModuleQuiz }
    ];
    const context = { runQuery: async () => courseModules } as unknown as ActionCtx;
    assert.deepEqual(await readFinishedModules(context, 'course' as Id<'courses'>, 4), [passing]);
  });
});
