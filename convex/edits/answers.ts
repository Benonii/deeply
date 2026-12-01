import { listModuleQuestions } from '../lib/quiz';

import type { ModulePack } from '../lib/courseSchema';
import type { QuizQuestion } from '../lib/types';

function readQuestionKey(question: QuizQuestion): string {
  return JSON.stringify([question.question, question.options, question.answer, question.conceptId]);
}

export function listChangedQuestionIds(before: ModulePack, after: ModulePack): string[] {
  const afterKeys = new Map(listModuleQuestions(after).map((question) => [question.id, readQuestionKey(question)]));
  return listModuleQuestions(before)
    .filter((question) => afterKeys.get(question.id) !== readQuestionKey(question))
    .map((question) => question.id);
}
