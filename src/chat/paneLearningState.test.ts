import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ConvexProvider } from 'convex/react';

import { quizPlacementExamples } from '../../convex/checks/quizPlacement/examples';
import { quizRepeatsExamples } from '../../convex/checks/quizRepeats/examples';
import { derivedKeysCheck, passwordsToKeysModule } from '../../convex/lib/fixtures/secretStorageModules';
import { listModuleQuestions, readQuizDraftId, readQuizSubjectId } from '../../convex/lib/quiz';
import { LearningHostContext } from '../engine/learningHost';
import { LessonContext, NO_LESSON } from '../engine/lesson';
import { PackModule } from '../engine/PackModule';
import { PaneQuiz } from './PaneQuiz';

import type { ReactElement } from 'react';
import type { ConvexReactClient } from 'convex/react';
import type { ModulePack } from '../../convex/lib/courseSchema';
import type { ConceptActivityRow, QuickCheckAnswerRow, QuizResult } from '../../convex/lib/types';
import type { LearningHost, LessonState } from '../types';

const courseId = 'g-split-custody';

const questions = listModuleQuestions(passwordsToKeysModule);

const sealedClient = {} as ConvexReactClient;

function buildHost(quizResults: QuizResult[] = []): LearningHost {
  return {
    askInChat: () => {},
    postExplainBack: () => {},
    quiz: {
      questionCount: () => questions.length,
      openQuiz: () => {},
      readResult: (moduleId) => quizResults.find((quizResult) => quizResult.moduleId === moduleId) ?? null
    }
  };
}

function readWrongChoice(questionIndex: number): number {
  const question = questions[questionIndex];
  return (question.answer + 1) % question.options.length;
}

function buildResult(choices: number[], completedAt: number): QuizResult {
  const answers = questions.map((question, index) => ({
    questionId: question.id,
    conceptId: question.conceptId,
    choice: choices[index],
    isCorrect: choices[index] === question.answer
  }));
  const correct = answers.filter((answer) => answer.isCorrect).length;
  return { moduleId: passwordsToKeysModule.id, correct, total: answers.length, completedAt, answers };
}

const perfectResult = buildResult([questions[0].answer, questions[1].answer], 20);

const halfResult = buildResult([questions[0].answer, readWrongChoice(1)], 20);

function buildLesson(overrides: Partial<LessonState> = {}): LessonState {
  return { ...NO_LESSON, courseId, moduleId: passwordsToKeysModule.id, ...overrides };
}

function saveAnswer(
  questionIndex: number,
  choice: number,
  updatedAt: number,
  answeredIn: 'quiz' | 'lesson' = 'quiz'
): [string, QuickCheckAnswerRow] {
  const question = questions[questionIndex];
  const checkId = answeredIn === 'quiz' ? readQuizDraftId(question.id) : readQuizSubjectId(question.id);
  const row = {
    userId: 'learner',
    courseId,
    moduleId: passwordsToKeysModule.id,
    checkId,
    choice,
    isCorrect: choice === question.answer,
    updatedAt
  };
  return [checkId, row];
}

function renderInPane(paneElement: ReactElement, lesson: LessonState, host: LearningHost): string {
  return renderToStaticMarkup(
    createElement(
      ConvexProvider,
      { client: sealedClient },
      createElement(
        LessonContext.Provider,
        { value: lesson },
        createElement(LearningHostContext.Provider, { value: host }, paneElement)
      )
    )
  );
}

function renderModule(pack: ModulePack, lesson = buildLesson(), host = buildHost()): string {
  return renderInPane(createElement(PackModule, { pack }), lesson, host);
}

function renderQuiz(
  lesson: LessonState,
  latestResult: QuizResult | null,
  pack: ModulePack = passwordsToKeysModule
): string {
  const quiz = createElement(PaneQuiz, {
    chatId: 'chat-split-custody',
    courseId,
    pack,
    latestResult,
    nextModule: { id: 'next-module', number: 3, title: 'Storing derived keys' },
    onOpenModule: () => {},
    onSent: () => {},
    onBack: () => {}
  });
  return renderInPane(quiz, lesson, buildHost());
}

function countPressed(html: string): number {
  return html.split('aria-pressed="true"').length - 1;
}

describe('quick checks in the course pane', () => {
  it('shows each quick check inline where the module places it', () => {
    const html = renderModule(quizPlacementExamples.passing);
    for (const question of questions) assert.ok(html.includes(question.question.slice(0, 40)), question.question);
  });

  it('still shows a quick check that sits between teaching sections', () => {
    const html = renderModule(quizPlacementExamples.checkBeforeItsContent);
    assert.ok(html.includes(derivedKeysCheck.type === 'check' ? derivedKeysCheck.q.slice(0, 40) : ''));
  });

  it('restores a saved quick check answer in the pane', () => {
    const lesson = buildLesson({ quickCheckAnswers: new Map([saveAnswer(1, 0, 10, 'lesson')]) });
    const html = renderModule(quizPlacementExamples.passing, lesson);
    assert.equal(html.split('class="right"').length - 1, 1);
  });
});

describe('the module quiz in the course pane', () => {
  it('opens a quiz never taken on question 1 with nothing picked, even after the lesson checks', () => {
    const lessonAnswers = new Map([saveAnswer(0, 2, 10, 'lesson'), saveAnswer(1, 1, 12, 'lesson')]);
    const html = renderQuiz(buildLesson({ quickCheckAnswers: lessonAnswers }), null);
    assert.match(html, /Question 1 of 2/);
    assert.equal(countPressed(html), 0);
  });

  it('resumes at the first question left open before leaving the module', () => {
    const lesson = buildLesson({ quickCheckAnswers: new Map([saveAnswer(0, 2, 10)]) });
    const html = renderQuiz(lesson, null);
    assert.match(html, /Question 2 of 2/);
    assert.equal(countPressed(html), 0);
  });

  it('restores every answer picked before leaving the module, ready to submit', () => {
    const lesson = buildLesson({ quickCheckAnswers: new Map([saveAnswer(0, 2, 10), saveAnswer(1, 1, 12)]) });
    const html = renderQuiz(lesson, null);
    assert.match(html, /Question 2 of 2/);
    assert.equal(countPressed(html), 1);
    assert.doesNotMatch(html, /Answer every question to submit/);
  });

  it('shows the stored result of a submitted quiz', () => {
    const answers = new Map([saveAnswer(0, 0, 10), saveAnswer(1, 0, 10)]);
    const latestResult = perfectResult;
    const html = renderQuiz(buildLesson({ quickCheckAnswers: answers }), latestResult);
    assert.match(html, /2 of 2 right/);
  });

  it('lists each question of a stored result with the right answer and the next step', () => {
    const html = renderQuiz(buildLesson(), halfResult);
    assert.match(html, /1 of 2 right/);
    for (const question of questions) assert.ok(html.includes(question.question.slice(0, 30)), question.question);
    assert.ok(html.includes(questions[1].options[questions[1].answer].slice(0, 20)));
    assert.match(html, /Your answer:/);
    assert.match(html, /Take it again/);
    assert.doesNotMatch(html, /Storing derived keys/);
  });

  it('asks the questions of the quiz list, and still shows an attempt made before the list', () => {
    const { passing } = quizRepeatsExamples;
    const newQuiz = renderQuiz(buildLesson(), null, passing);
    assert.match(newQuiz, new RegExp(`Question 1 of ${passing.quiz?.length}`));
    assert.ok(newQuiz.includes((passing.quiz?.[0].q ?? 'no quiz list').slice(0, 30)));
    assert.equal(renderQuiz(buildLesson(), halfResult, passing), renderQuiz(buildLesson(), halfResult));
  });

  it('offers the next module after a perfect score', () => {
    const html = renderQuiz(buildLesson(), perfectResult);
    assert.match(html, /Storing derived keys/);
    assert.doesNotMatch(html, /Your answer:/);
  });

  it('resumes a retake from the answers picked after the stored result', () => {
    const answers = new Map([saveAnswer(0, 1, 10), saveAnswer(1, 0, 30)]);
    const latestResult = halfResult;
    const html = renderQuiz(buildLesson({ quickCheckAnswers: answers }), latestResult);
    assert.doesNotMatch(html, /1 of 2 right/);
    assert.match(html, /Question 1 of 2/);
    assert.equal(countPressed(html), 0);
  });

  it('shows the last result beside the quiz button at the end of the module', () => {
    const latestResult = halfResult;
    const html = renderModule(quizPlacementExamples.passing, buildLesson(), buildHost([latestResult]));
    assert.match(html, /1 of 2 right/);
  });
});

describe('explain-back in the course pane', () => {
  const subjectId = `explainback:${passwordsToKeysModule.id}/one-secret-many-keys/3`;

  function renderWithActivity(detail: ConceptActivityRow['detail']): string {
    const row = {
      deviceId: 'device',
      courseId,
      moduleId: passwordsToKeysModule.id,
      conceptId: 'key-derivation',
      subjectId,
      detail,
      updatedAt: 10
    };
    return renderModule(quizPlacementExamples.passing, buildLesson({ activityBySubject: new Map([[subjectId, row]]) }));
  }

  it('shows the mark of an answer given in the chat', () => {
    const points = [
      { isMet: true, note: 'Names the guessable password.' },
      { isMet: false, note: 'Does not say why slowness matters.' }
    ];
    const html = renderWithActivity({
      kind: 'explainBack',
      text: 'A password can be guessed.',
      status: 'graded',
      points,
      isPass: false,
      gradedAt: 11
    });
    assert.match(html, /Marked · 1 of 2 points, not yet/);
    assert.match(html, /Does not say why slowness matters\./);
  });

  it('shows an answer that is saved but not marked yet', () => {
    const html = renderWithActivity({ kind: 'explainBack', text: 'Draft', status: 'pending grading' });
    assert.match(html, /Saved · not marked/);
  });
});
