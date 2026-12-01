import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { iteratorProtocolModule, writingGeneratorsModule } from './fixtures/pythonGeneratorsModules';
import { listModuleQuestions, readOptionLetter, readQuizSubjectId, scoreQuizAnswers } from './quiz';
import { findQuizPromptPath } from './quiz';
import { quizPlacementExamples } from '../checks/quizPlacement/examples';

const questions = listModuleQuestions(writingGeneratorsModule);

describe('findQuizPromptPath', () => {
  it('places the one quiz prompt at the first check block when only checks and explain-backs follow it', () => {
    assert.equal(findQuizPromptPath(quizPlacementExamples.passing), 'passwords-to-keys/check-yourself/0');
  });

  it('shows no inline prompt when teaching follows a check block, leaving the end-of-module button', () => {
    assert.equal(findQuizPromptPath(quizPlacementExamples.quizBeforeContent), null);
  });

  it('shows no prompt for a module without checks', () => {
    assert.equal(findQuizPromptPath(quizPlacementExamples.withoutChecks), null);
  });
});

describe('listModuleQuestions', () => {
  it('lists every check block of a module in reading order', () => {
    assert.equal(questions.length, 2);
    assert.deepEqual(
      questions.map((question) => question.sectionId),
      ['yield-suspends', 'why-memory-stays-flat']
    );
  });

  it('points each question at the section that teaches its concept, even when the quiz sits at the end', () => {
    const [first] = questions;
    assert.match(first?.id ?? '', /^writing-generators\/why-memory-stays-flat\/\d+$/);
    assert.equal(first?.conceptId, 'generator-function');
    assert.equal(first?.sectionTitle, 'yield suspends, return ends');
    assert.equal(first?.answer, 0);
  });

  it('uses the same subject id as an inline check, so mastery rows line up', () => {
    assert.equal(readQuizSubjectId('writing-generators/yield-suspends/3'), 'check:writing-generators/yield-suspends/3');
  });

  it('returns nothing for a module without checks', () => {
    const noChecks = {
      ...iteratorProtocolModule,
      sections: iteratorProtocolModule.sections.map((section) => ({
        ...section,
        blocks: section.blocks.filter((block) => block.type !== 'check')
      }))
    };
    assert.deepEqual(listModuleQuestions(noChecks), []);
  });
});

describe('scoreQuizAnswers', () => {
  const [first, second] = questions;
  const rightFirst = { questionId: first?.id ?? '', choice: first?.answer ?? 0 };
  const wrongSecond = { questionId: second?.id ?? '', choice: ((second?.answer ?? 0) + 1) % 2 };

  it('marks each answer and tallies the score per concept', () => {
    const scoring = scoreQuizAnswers(questions, [rightFirst, wrongSecond]);
    assert.equal(scoring.kind, 'scored');
    if (scoring.kind !== 'scored') return;
    assert.equal(scoring.correct, 1);
    assert.equal(scoring.total, 2);
    assert.deepEqual(
      scoring.answers.map((answer) => answer.isCorrect),
      [true, false]
    );
    assert.deepEqual(scoring.scoreByConcept, {
      'generator-function': { correct: 1, total: 1 },
      'lazy-evaluation': { correct: 0, total: 1 }
    });
  });

  it('keeps the answers in question order whatever order they arrive in', () => {
    const scoring = scoreQuizAnswers(questions, [wrongSecond, rightFirst]);
    assert.equal(scoring.kind === 'scored' && scoring.answers[0]?.questionId, first?.id);
  });

  it('refuses a quiz with a question left blank', () => {
    assert.deepEqual(scoreQuizAnswers(questions, [rightFirst]), {
      kind: 'rejected',
      problem: 'Answer every question before you submit.'
    });
  });

  it('refuses two answers to the same question', () => {
    const scoring = scoreQuizAnswers(questions, [rightFirst, rightFirst]);
    assert.equal(scoring.kind, 'rejected');
  });

  it('refuses a question that is not in the module', () => {
    const scoring = scoreQuizAnswers(questions, [rightFirst, { questionId: 'other/section/0', choice: 0 }]);
    assert.deepEqual(scoring, { kind: 'rejected', problem: 'That quiz has changed. Reopen it and try again.' });
  });

  it('refuses a choice that is not one of the options', () => {
    const scoring = scoreQuizAnswers(questions, [rightFirst, { questionId: second?.id ?? '', choice: 9 }]);
    assert.deepEqual(scoring, { kind: 'rejected', problem: 'One of those answers is not an option.' });
  });

  it('refuses a module with no questions', () => {
    assert.equal(scoreQuizAnswers([], []).kind, 'rejected');
  });
});

describe('readOptionLetter', () => {
  it('names options A to E', () => {
    assert.equal(readOptionLetter(0), 'A');
    assert.equal(readOptionLetter(4), 'E');
  });
});
