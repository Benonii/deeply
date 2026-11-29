import { useMemo, useState } from 'react';
import { useMutation } from 'convex/react';
import { anyApi } from 'convex/server';

import { listModuleQuestions } from '../../convex/lib/quiz';
import { deviceId } from '../platform/convexClient';

import type { QuizSubmitResult } from '../../convex/lib/types';
import type { PaneQuizInput, QuizDraft, QuizSubmitState } from '../types';

const EMPTY_DRAFT: QuizDraft = { index: 0, choices: {} };

const OFFLINE_MESSAGE = "Couldn't send your answers. Check your connection and submit again.";

export function usePaneQuiz({ chatId, courseId, pack, onSent }: PaneQuizInput) {
  const questions = useMemo(() => listModuleQuestions(pack), [pack]);
  const submitQuiz = useMutation(anyApi.quizzes.submit);
  const [draft, setDraft] = useState<QuizDraft>(EMPTY_DRAFT);
  const [submitState, setSubmitState] = useState<QuizSubmitState>({ kind: 'answering' });
  const isComplete = questions.every((question) => draft.choices[question.id] !== undefined);
  const pick = (questionId: string, choice: number) =>
    setDraft((current) => ({ ...current, choices: { ...current.choices, [questionId]: choice } }));
  const goTo = (index: number) => setDraft((current) => ({ ...current, index }));
  const restart = () => {
    setDraft(EMPTY_DRAFT);
    setSubmitState({ kind: 'answering' });
  };
  const submit = async () => {
    if (!isComplete || submitState.kind === 'sending') return;
    setSubmitState({ kind: 'sending' });
    const choices = questions.map((question) => ({
      questionId: question.id,
      choice: draft.choices[question.id] ?? -1
    }));
    try {
      const submission = (await submitQuiz({
        chatId,
        courseId,
        moduleId: pack.id,
        deviceId: deviceId(),
        choices
      })) as QuizSubmitResult;
      if (submission.status === 'submitted') {
        setSubmitState({ kind: 'sent', correct: submission.correct, total: submission.total });
        onSent();
      } else {
        setSubmitState({
          kind: 'refused',
          message: submission.status === 'auth' ? 'Sign in to take the quiz.' : submission.message
        });
      }
    } catch (caughtError) {
      console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
      setSubmitState({ kind: 'refused', message: OFFLINE_MESSAGE });
    }
  };
  return { questions, draft, submitState, isComplete, pick, goTo, restart, submit };
}
