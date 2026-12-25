import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { quizRepeatsExamples } from '../checks/quizRepeats/examples';
import { writingGeneratorsModule } from './fixtures/pythonGeneratorsModules';
import { listModuleQuestions } from './quiz';
import { buildQuizReview, formatFallbackSummary, formatQuizReviewForModel } from './quizReview';

import type { QuizAttemptView } from './types';

const [first, second] = listModuleQuestions(writingGeneratorsModule);

function attemptWith(isSecondRight: boolean): QuizAttemptView {
  const secondChoice = isSecondRight ? (second?.answer ?? 0) : ((second?.answer ?? 0) + 1) % 2;
  return {
    attemptId: 'attempt-1',
    courseId: 'python-generators',
    moduleId: 'writing-generators',
    answers: [
      { questionId: first?.id ?? '', conceptId: 'generator-function', choice: first?.answer ?? 0, isCorrect: true },
      { questionId: second?.id ?? '', conceptId: 'lazy-evaluation', choice: secondChoice, isCorrect: isSecondRight }
    ]
  };
}

describe('buildQuizReview', () => {
  const review = buildQuizReview(attemptWith(false), writingGeneratorsModule);

  it('scores the attempt and names the module', () => {
    assert.equal(review.correct, 1);
    assert.equal(review.total, 2);
    assert.equal(review.moduleNumber, writingGeneratorsModule.n);
    assert.equal(review.moduleTitle, 'Writing generators');
  });

  it('shows what was picked, what was right and why, for each question', () => {
    const miss = review.items[1];
    assert.equal(miss?.isCorrect, false);
    assert.equal(miss?.correctAnswer, second?.options[second.answer]);
    assert.notEqual(miss?.pickedAnswer, miss?.correctAnswer);
    assert.equal(miss?.explain, second?.explain);
    assert.match(miss?.pickedLetter ?? '', /^[A-E]$/);
  });

  it('links only the sections behind a miss, once each', () => {
    assert.deepEqual(review.reread, [{ sectionId: 'why-memory-stays-flat', sectionTitle: 'Why memory stays flat' }]);
  });

  it('writes its own summary when the model gave none', () => {
    assert.match(review.summary, /^1 of 2 right\. One miss to fix, starting with "/);
  });

  it('keeps the model summary on one line and caps its length', () => {
    const written = buildQuizReview(attemptWith(false), writingGeneratorsModule, `  Good.\n\n${'x'.repeat(900)}`);
    assert.ok(written.summary.startsWith('Good. x'));
    assert.ok(written.summary.length <= 600);
  });

  it('says there is nothing to reread when every answer is right', () => {
    const perfect = buildQuizReview(attemptWith(true), writingGeneratorsModule);
    assert.deepEqual(perfect.reread, []);
    assert.equal(formatFallbackSummary(perfect), 'All 2 right. Nothing to reread in this module.');
  });
});

describe('the review of a quiz taken before the module got a quiz list', () => {
  it('still finds every answer', () => {
    const { quiz } = quizRepeatsExamples.passing;
    const withQuizList = { ...writingGeneratorsModule, quiz };
    assert.deepEqual(
      buildQuizReview(attemptWith(false), withQuizList),
      buildQuizReview(attemptWith(false), writingGeneratorsModule)
    );
  });
});

describe('formatQuizReviewForModel', () => {
  it('stores the review as short lines the model can read later', () => {
    const text = formatQuizReviewForModel(buildQuizReview(attemptWith(false), writingGeneratorsModule));
    const lines = text.split('\n');
    assert.equal(lines[0], 'Quiz review, module 2 "Writing generators": 1 of 2 right.');
    assert.match(lines[1] ?? '', /^Q1: .* You picked A ".*", right\.$/);
    assert.match(
      lines[2] ?? '',
      /^Q2: .* You picked [A-E] ".*", wrong\. The answer is [A-E] ".*"\. .* \(section "Why memory stays flat"\)$/
    );
  });
});
