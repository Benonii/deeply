import { useMemo, useState } from 'react';
import { useMutation } from 'convex/react';
import { anyApi } from 'convex/server';

import { listModuleQuestions, readQuizDraftId } from '../../convex/lib/quiz';
import { useLesson } from '../engine/lesson';
import { deviceId } from '../platform/browserLearner';
import { readFirstOpenIndex, readQuizDraftChoices } from './paneQuizDraft';

import type { QuizSubmitResult } from '../../convex/lib/types';
import type { PaneQuizInput, QuizSubmitState } from '../types';

const OFFLINE_MESSAGE = "Couldn't send your answers. Check your connection and submit again.";

export function usePaneQuiz({ chatId, courseId, pack, latestResult, onSent }: PaneQuizInput) {
  const questions = useMemo(() => listModuleQuestions(pack), [pack]);
  const { quickCheckAnswers, saveQuickCheckAnswer } = useLesson();
  const submitQuiz = useMutation(anyApi.quizzes.submit);
  const [pickedChoices, setPickedChoices] = useState<Record<string, number>>({});
  const [chosenIndex, setChosenIndex] = useState<number | null>(null);
  const [isRetaking, setIsRetaking] = useState(false);
  const [submitState, setSubmitState] = useState<QuizSubmitState>({ kind: 'answering' });
  const answeredAfter = latestResult?.completedAt ?? 0;
  const savedChoices = readQuizDraftChoices({ questions, answers: quickCheckAnswers, answeredAfter });
  const choices = { ...savedChoices, ...pickedChoices };
  const index = chosenIndex ?? readFirstOpenIndex(questions, choices);
  const isComplete = questions.every((question) => choices[question.id] !== undefined);
  const shownResult = latestResult !== null && !isRetaking && Object.keys(choices).length === 0 ? latestResult : null;
  const pick = (questionId: string, choice: number) => {
    setChosenIndex(index);
    setPickedChoices((current) => ({ ...current, [questionId]: choice }));
    const question = questions.find((candidate) => candidate.id === questionId);
    if (!courseId || !question) return;
    saveQuickCheckAnswer({ checkId: readQuizDraftId(questionId), choice, isCorrect: choice === question.answer });
  };
  const goTo = (nextIndex: number) => setChosenIndex(nextIndex);
  const restart = () => {
    setPickedChoices({});
    setChosenIndex(0);
    setIsRetaking(true);
    setSubmitState({ kind: 'answering' });
  };
  const submit = async () => {
    if (!isComplete || submitState.kind === 'sending') return;
    setSubmitState({ kind: 'sending' });
    const submittedChoices = questions.map((question) => ({
      questionId: question.id,
      choice: choices[question.id] ?? -1
    }));
    try {
      const submission = (await submitQuiz({
        chatId,
        courseId,
        moduleId: pack.id,
        deviceId: deviceId(),
        choices: submittedChoices
      })) as QuizSubmitResult;
      if (submission.status === 'submitted') {
        setPickedChoices({});
        setIsRetaking(false);
        setChosenIndex(null);
        setSubmitState({ kind: 'sent', correct: submission.correct, total: submission.total, choices });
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
  return { questions, index, choices, submitState, shownResult, isComplete, pick, goTo, restart, submit };
}
