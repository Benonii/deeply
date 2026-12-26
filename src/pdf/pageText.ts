import type { TextRun } from './types';

const BASELINE_TOLERANCE = 0.5;

const TITLE_MINIMUM_LETTERS = 3;

const TITLE_MAX_LENGTH = 200;

const readBaseline = (run: TextRun) => run.transform[5];

const isHorizontal = (run: TextRun) => run.transform[1] === 0 && run.transform[2] === 0;

const collapseSpaces = (text: string) => text.replace(/\s+/g, ' ').trim();

function needsSpace(previous: TextRun | null, run: TextRun, line: string): boolean {
  if (!previous || /\s$/.test(line) || /^\s/.test(run.str)) return false;
  return Math.abs(readBaseline(previous) - readBaseline(run)) > BASELINE_TOLERANCE;
}

export function buildPageLines(runs: TextRun[]): string[] {
  const lines: string[] = [];
  let line = '';
  let previous: TextRun | null = null;
  for (const run of runs) {
    if (run.str) {
      line += needsSpace(previous, run, line) ? ` ${run.str}` : run.str;
      previous = run;
    }
    if (!run.hasEOL) continue;
    lines.push(line);
    line = '';
    previous = null;
  }
  return [...lines, line].map(collapseSpaces).filter((text) => text.length > 0);
}

export function findLargestText(runs: TextRun[]): string {
  const candidates = runs.filter(
    (run) => isHorizontal(run) && (run.str.match(/\p{L}/gu)?.length ?? 0) >= TITLE_MINIMUM_LETTERS
  );
  const largestHeight = Math.max(0, ...candidates.map((run) => run.height));
  const titleRuns = candidates.filter((run) => largestHeight - run.height <= BASELINE_TOLERANCE);
  return collapseSpaces(titleRuns.map((run) => run.str).join(' ')).slice(0, TITLE_MAX_LENGTH);
}
