import { readQuizSubjectId } from '../../convex/lib/quiz';

import type { QuizQuestion } from '../../convex/lib/types';
import type { QuizDraftInput } from '../types';

export function readQuizDraftChoices({ questions, answers, answeredAfter }: QuizDraftInput): Record<string, number> {
  const choices: Record<string, number> = {};
  for (const question of questions) {
    const answer = answers.get(readQuizSubjectId(question.id));
    if (!answer || answer.updatedAt <= answeredAfter || answer.choice >= question.options.length) continue;
    choices[question.id] = answer.choice;
  }
  return choices;
}

export function readFirstOpenIndex(questions: QuizQuestion[], choices: Record<string, number>): number {
  const openIndex = questions.findIndex((question) => choices[question.id] === undefined);
  return openIndex === -1 ? Math.max(0, questions.length - 1) : openIndex;
}
