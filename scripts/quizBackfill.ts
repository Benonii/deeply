import { checkQuizRepeats } from '../convex/checks/quizRepeats/check.ts';
import { quizTransferCheck } from '../convex/checks/quizTransfer/check.ts';
import { termOrderCheck } from '../convex/checks/termOrder/check.ts';
import { lintQuizLength, lintQuizList } from '../convex/lib/quizList.ts';

import type { ConceptMap } from '../convex/lib/conceptMapSchema.ts';
import type { ModulePack } from '../convex/lib/courseSchema.ts';
import type { ModuleToBackfill } from './types.ts';

const EMPTY_MAP: ConceptMap = {
  goal: { text: 'none', conceptIds: [] },
  concepts: [],
  edges: [],
  modules: [],
  sources: []
} as unknown as ConceptMap;

export const nameQuizFile = (courseSlug: string, moduleNumber: number): string =>
  `${courseSlug}-module-${moduleNumber}.json`;

const listConceptNotes = (pack: ModulePack, earlierPacks: ModulePack[]): string[] => {
  if (pack.schemaVersion !== 2) return [];
  const taughtConceptIds = new Set([...earlierPacks, pack].flatMap((taught) => taught.conceptIds ?? []));
  return (pack.quiz ?? [])
    .filter((question) => question.conceptId === undefined || !taughtConceptIds.has(question.conceptId))
    .map((question) => `quiz ${question.id}: ${question.conceptId ?? 'no concept'} is not taught by then`);
};

export const listQuizNotes = async (stored: ModuleToBackfill, courseModules: ModuleToBackfill[]): Promise<string[]> => {
  const { pack } = stored;
  const otherModules = courseModules.filter((other) => other.moduleNumber !== stored.moduleNumber);
  const earlierPacks = otherModules.filter((other) => other.moduleNumber < stored.moduleNumber).map(({ pack }) => pack);
  const input = {
    pack,
    map: EMPTY_MAP,
    termsTaughtEarlier: earlierPacks.flatMap((earlier) => earlier.glossary ?? [])
  };
  const outcomes = await Promise.all([quizTransferCheck.run(input), termOrderCheck.run(input)]);
  const repeats = checkQuizRepeats(
    pack,
    otherModules.map((other) => other.pack)
  );
  return [
    ...lintQuizList(pack),
    ...lintQuizLength(pack),
    ...listConceptNotes(pack, earlierPacks),
    ...outcomes
      .flatMap((outcome) => outcome.problems)
      .filter((problem) => problem.where.startsWith(`${pack.id}/quiz `))
      .map((problem) => `${problem.where}: ${problem.message}`),
    ...(repeats.pass ? [] : [repeats.fixNote])
  ];
};
