import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { iteratorProtocolModule, writingGeneratorsModule } from './fixtures/pythonGeneratorsModules';
import { quizRepeatsExamples } from '../checks/quizRepeats/examples';
import { listModuleQuestions, readOptionLetter, readQuizSubjectId, scoreQuizAnswers } from './quiz';
import { listAttemptedQuestions, listEveryQuestion, readLatestQuizResults } from './quiz';

const questions = listModuleQuestions(writingGeneratorsModule);

const { noQuizList, passing: withQuizList } = quizRepeatsExamples;

describe('readLatestQuizResults', () => {
  const answer = (isCorrect: boolean) => ({ questionId: 'q', conceptId: 'c', choice: 0, isCorrect });

  it('keeps the newest attempt of each module with its score and answers', () => {
    const newestAnswers = [answer(true), answer(false)];
    const latestResults = readLatestQuizResults([
      { moduleId: 'encryption-primitives', answers: newestAnswers, completedAt: 30 },
      { moduleId: 'encryption-primitives', answers: [answer(false), answer(false)], completedAt: 10 },
      { moduleId: 'passwords-to-keys', answers: [answer(true)], completedAt: 20 }
    ]);
    assert.deepEqual(latestResults, [
      { moduleId: 'encryption-primitives', correct: 1, total: 2, completedAt: 30, answers: newestAnswers },
      { moduleId: 'passwords-to-keys', correct: 1, total: 1, completedAt: 20, answers: [answer(true)] }
    ]);
  });

  it('leaves out an attempt whose questions were all edited since, so it is not shown as 0 of 0', () => {
    const latestResults = readLatestQuizResults([
      { moduleId: 'encryption-primitives', answers: [], completedAt: 30 },
      { moduleId: 'encryption-primitives', answers: [answer(false)], completedAt: 10 },
      { moduleId: 'passwords-to-keys', answers: [], completedAt: 20 }
    ]);
    assert.deepEqual(latestResults, [
      { moduleId: 'encryption-primitives', correct: 0, total: 1, completedAt: 10, answers: [answer(false)] }
    ]);
  });

  it('returns nothing before any quiz is submitted', () => {
    assert.deepEqual(readLatestQuizResults([]), []);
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

  it('points each question at the section that teaches its concept, even when the check sits later', () => {
    const [yieldSuspends, whyMemoryStaysFlat] = writingGeneratorsModule.sections;
    const movedCheck = yieldSuspends.blocks.filter((block) => block.type === 'check');
    const movedPack = {
      ...writingGeneratorsModule,
      sections: [
        { ...yieldSuspends, blocks: yieldSuspends.blocks.filter((block) => block.type !== 'check') },
        { ...whyMemoryStaysFlat, blocks: [...movedCheck, ...whyMemoryStaysFlat.blocks] }
      ]
    };
    const [first] = listModuleQuestions(movedPack);
    assert.match(first?.id ?? '', /^writing-generators\/why-memory-stays-flat\/0$/);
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

describe('the questions of a module with a quiz list', () => {
  const oldQuestions = listModuleQuestions(noQuizList);
  const newQuestions = listModuleQuestions(withQuizList);
  const firstChoice = (questionId: string) => ({ [questionId]: 0 });

  it('come from the list, with an id of two parts and the section that teaches the answer', () => {
    assert.deepEqual(
      newQuestions.map((question) => question.id),
      withQuizList.quiz?.map((question) => `passwords-to-keys/${question.id}`)
    );
    for (const question of newQuestions)
      assert.equal(
        question.sectionTitle,
        withQuizList.sections.find((section) => section.id === question.sectionId)?.title
      );
  });

  it('are looked up in the quick checks and the list, so an older answer is still found', () => {
    assert.deepEqual(listEveryQuestion(withQuizList), [...oldQuestions, ...newQuestions]);
    assert.deepEqual(listEveryQuestion(noQuizList), oldQuestions);
  });

  it('are the ones the person answered when an attempt is shown again', () => {
    assert.deepEqual(listAttemptedQuestions(withQuizList, firstChoice(oldQuestions[0].id)), oldQuestions);
    assert.deepEqual(listAttemptedQuestions(withQuizList, firstChoice(newQuestions[1].id)), newQuestions);
    assert.deepEqual(listAttemptedQuestions(noQuizList, firstChoice(oldQuestions[0].id)), oldQuestions);
  });

  it('refuse answers from a tab that still shows the older quiz', () => {
    const olderAnswers = oldQuestions.map((question) => ({ questionId: question.id, choice: 0 }));
    assert.deepEqual(scoreQuizAnswers(newQuestions, olderAnswers), {
      kind: 'rejected',
      problem: 'That quiz has changed. Reopen it and try again.'
    });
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
