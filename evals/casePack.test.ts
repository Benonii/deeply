import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { quizRepeatsExamples } from '../convex/checks/quizRepeats/examples';
import { stripAnswerKeys } from './casePack';

describe('the module text of a blind test', () => {
  const { noQuizList, passing } = quizRepeatsExamples;

  it('holds no answer and no explanation, for quick checks and for the quiz list', () => {
    const text = JSON.stringify(stripAnswerKeys(passing));
    assert.doesNotMatch(text, /"answer":|"explain":/);
    for (const question of passing.quiz ?? []) assert.ok(text.includes(JSON.stringify(question.q)));
  });

  it('has no quiz key when the module has no quiz list', () => {
    assert.equal(JSON.stringify(stripAnswerKeys(noQuizList)).includes('"quiz":'), false);
  });
});
