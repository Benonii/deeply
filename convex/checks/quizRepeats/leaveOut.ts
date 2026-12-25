import { FEWEST_QUIZ_QUESTIONS } from '../../lib/quizList';
import { listQuickChecks, shorten, stripMarks } from '../moduleText';
import { findQuizRepeats } from './compare';
import { quizRepeatsThresholds } from './thresholds';

import type { ModulePack } from '../../lib/courseSchema';
import type { ComparedQuestion, QuestionKind, QuestionRepeat, TrimmedModule } from '../types';

function describeLeftOut({ kind, position, question }: ComparedQuestion): string {
  return `${kind} ${position} "${shorten(stripMarks(question), quizRepeatsThresholds.questionCharsInFixNote)}"`;
}

function listPositions(repeats: QuestionRepeat[], kind: QuestionKind): Set<number> {
  return new Set(repeats.filter(({ repeated }) => repeated.kind === kind).map(({ repeated }) => repeated.position));
}

function leaveOutQuickChecks(pack: ModulePack, positions: Set<number>): ModulePack['sections'] {
  let position = 0;
  return pack.sections.map((section) => ({
    ...section,
    blocks: section.blocks.filter((block) => {
      if (block.type !== 'check') return true;
      position += 1;
      return !positions.has(position);
    })
  }));
}

function countQuizQuestions(pack: ModulePack): number {
  return pack.quiz?.length ?? listQuickChecks(pack).length;
}

export function leaveOutRepeats(pack: ModulePack, otherModules: ModulePack[]): TrimmedModule | null {
  const repeats = findQuizRepeats(pack, otherModules);
  if (repeats.length === 0) return { pack, leftOut: [] };
  const repeatedInQuiz = listPositions(repeats, 'quiz question');
  const quiz = pack.quiz?.filter((_question, index) => !repeatedInQuiz.has(index + 1));
  const sections = leaveOutQuickChecks(pack, listPositions(repeats, 'quick check'));
  const trimmed = { ...pack, sections, ...(quiz ? { quiz } : {}) };
  const hasEmptySection = sections.some((section) => section.blocks.length === 0);
  if (hasEmptySection || countQuizQuestions(trimmed) < FEWEST_QUIZ_QUESTIONS) return null;
  return { pack: trimmed, leftOut: repeats.map(({ repeated }) => describeLeftOut(repeated)) };
}
