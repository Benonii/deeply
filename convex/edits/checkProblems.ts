import type { CheckProblem, CheckResult } from '../checks/types';
import type { EditCheckReport } from './types';

const EMPTY_REPORT: EditCheckReport = { checkResults: [], lintProblems: [] };

const BLOCK_POSITION = /\b(block|quiz) \d+/g;

const BLOCK_COUNT = /\b\d+ (teaching )?blocks?\b/g;

const QUOTED_TEXT = /"[^"]*"/g;

function hidePositions(text: string): string {
  return text.replace(BLOCK_POSITION, '$1 #').replace(BLOCK_COUNT, '# $1blocks').replace(QUOTED_TEXT, '"…"');
}

function readProblemKey(problem: CheckProblem): string {
  return hidePositions(`${problem.where}|${problem.message}`);
}

function listNewProblems(edited: CheckResult, baseline: CheckResult | undefined): CheckProblem[] {
  if (!baseline || baseline.pass) return edited.problems;
  const known = new Set(baseline.problems.map(readProblemKey));
  return edited.problems.filter((problem) => !known.has(readProblemKey(problem)));
}

function writeCheckNote(edited: CheckResult, baseline: CheckResult | undefined): string | null {
  const newProblems = listNewProblems(edited, baseline);
  if (newProblems.length === 0) return null;
  const isAllNew = !baseline || baseline.pass;
  if (isAllNew && edited.fixNote.length > 0) return `${edited.checkId}: ${edited.fixNote}`;
  return `${edited.checkId}: ${newProblems.map((problem) => `${problem.where}: ${problem.message}`).join('; ')}`;
}

export function listNewFixNotes(edited: EditCheckReport, baseline: EditCheckReport | null): string[] {
  const before = baseline ?? EMPTY_REPORT;
  const knownLint = new Set(before.lintProblems);
  const lintNotes = edited.lintProblems
    .filter((problem) => !knownLint.has(problem))
    .map((problem) => `lesson rule: ${problem}`);
  const checkNotes = edited.checkResults
    .filter((checkResult) => checkResult.mode === 'on' && !checkResult.pass)
    .flatMap((checkResult) => {
      const baselineResult = before.checkResults.find((candidate) => candidate.checkId === checkResult.checkId);
      const note = writeCheckNote(checkResult, baselineResult);
      return note ? [note] : [];
    });
  return [...lintNotes, ...checkNotes];
}

export function prefixNotes(prefix: string, notes: string[]): string[] {
  return notes.map((note) => `${prefix}: ${note}`);
}
