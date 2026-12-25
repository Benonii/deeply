import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { quizRepeatsExamples } from '../checks/quizRepeats/examples';
import { leaveOutModuleRepeats, listModuleRepeatNotes } from './quizRepeatNotes';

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
});
