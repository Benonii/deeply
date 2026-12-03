import type { QuizAttemptAnswer } from '../../convex/lib/types';
import type { ShellModule } from '../platform/model';
import type { PaneQuizNextModule } from '../types';

export function readResultChoices(answers: QuizAttemptAnswer[]): Record<string, number> {
  return Object.fromEntries(answers.map((answer) => [answer.questionId, answer.choice]));
}

export function readNextModule(modules: ShellModule[], moduleId: string): PaneQuizNextModule | null {
  const index = modules.findIndex((courseModule) => courseModule.id === moduleId);
  const nextModule = index === -1 ? undefined : modules[index + 1];
  if (nextModule?.status !== 'ready') return null;
  return { id: nextModule.id, number: nextModule.n, title: nextModule.title };
}

export function readQuizHeadline(correct: number, total: number): string {
  const missed = total - correct;
  if (missed === 0) return 'Every answer right.';
  if (correct === 0) return 'None right this time.';
  return missed === 1 ? 'One answer to review.' : `${missed} answers to review.`;
}
