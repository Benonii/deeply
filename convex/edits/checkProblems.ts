import type { CheckProblem, CheckResult } from '../checks/types';
import type { EditCheckReport, MovedSection } from './types';

const EMPTY_REPORT: EditCheckReport = { checkResults: [], lintProblems: [] };

const BLOCK_POSITION = /\b(block|quiz|check|question) \d+/g;

const BLOCK_COUNT = /\b\d+ (teaching )?blocks?\b/g;

const SECTION_COUNT = /\b\d+ teaching sections?\b/g;

const QUOTED_TEXT = /"[^"]*"/g;

const NUMBER = /\d+/g;

function hidePositions(text: string): string {
  return text
    .replace(BLOCK_POSITION, '$1 #')
    .replace(BLOCK_COUNT, '# $1blocks')
    .replace(SECTION_COUNT, '# teaching sections')
    .replace(QUOTED_TEXT, '"…"');
}

function nameOldSection(text: string, moved: MovedSection | null): string {
  if (!moved) return text;
  return text.replace(new RegExp(`(?<![\\w-])${moved.newSectionId}(?![\\w-])`, 'g'), moved.oldSectionId);
}

function readProblemKey({ where, message, size }: CheckProblem, moved: MovedSection | null): string {
  const text = size === undefined ? message : message.replace(NUMBER, '#');
  return hidePositions(nameOldSection(`${where}|${text}`, moved));
}

function listNewProblems(
  edited: CheckResult,
  baseline: CheckResult | undefined,
  moved: MovedSection | null
): CheckProblem[] {
  if (!baseline || baseline.pass) return edited.problems;
  const knownSizes = new Map(baseline.problems.map((problem) => [readProblemKey(problem, moved), problem.size ?? 0]));
  return edited.problems.filter((problem) => {
    const knownSize = knownSizes.get(readProblemKey(problem, moved));
    return knownSize === undefined || (problem.size ?? 0) > knownSize;
  });
}

function writeCheckNote(
  edited: CheckResult,
  baseline: CheckResult | undefined,
  moved: MovedSection | null
): string | null {
  const newProblems = listNewProblems(edited, baseline, moved);
  if (newProblems.length === 0) return null;
  const isAllNew = !baseline || baseline.pass;
  if (isAllNew && edited.fixNote.length > 0) return `${edited.checkId}: ${edited.fixNote}`;
  return `${edited.checkId}: ${newProblems.map((problem) => `${problem.where}: ${problem.message}`).join('; ')}`;
}

export function listNewFixNotes(
  edited: EditCheckReport,
  baseline: EditCheckReport | null,
  moved: MovedSection | null = null
): string[] {
  const before = baseline ?? EMPTY_REPORT;
  const knownLint = new Set(before.lintProblems.map((problem) => nameOldSection(problem, moved)));
  const lintNotes = edited.lintProblems
    .filter((problem) => !knownLint.has(nameOldSection(problem, moved)))
    .map((problem) => `lesson rule: ${problem}`);
  const checkNotes = edited.checkResults
    .filter((checkResult) => checkResult.mode === 'on' && !checkResult.pass)
    .flatMap((checkResult) => {
      const baselineResult = before.checkResults.find((candidate) => candidate.checkId === checkResult.checkId);
      const note = writeCheckNote(checkResult, baselineResult, moved);
      return note ? [note] : [];
    });
  return [...lintNotes, ...checkNotes];
}

export function prefixNotes(prefix: string, notes: string[]): string[] {
  return notes.map((note) => `${prefix}: ${note}`);
}
