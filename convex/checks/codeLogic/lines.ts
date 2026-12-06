import { readLanguageEntry } from '../../lib/codeLogicRun';

import type { CodeLogicStatement } from '../../lib/types';
import type { CodeLogicSubject, StepRange } from '../types';

export function describeRange([first, last]: [number, number]): string {
  return first === last ? `line ${first}` : `lines ${first}-${last}`;
}

export function listStepRanges({ version }: CodeLogicSubject): StepRange[] {
  return version.logic.steps.flatMap((step, index) =>
    (readLanguageEntry(step.lines, version.language) ?? []).map((range) => ({ step: index, range }))
  );
}

export function isRangeInside([first, last]: [number, number], lineCount: number): boolean {
  return first <= last && last <= lineCount;
}

const describeRuns = (lineNumbers: number[]): string => {
  const runs: [number, number][] = [];
  for (const line of lineNumbers) {
    const last = runs.at(-1);
    if (last !== undefined && last[1] === line - 1) last[1] = line;
    else runs.push([line, line]);
  }
  return runs.map(describeRange).join(', ');
};

const describeOwnership = (lineNumbers: number[], owner: string) =>
  `${describeRuns(lineNumbers)} ${lineNumbers.length === 1 ? 'belongs' : 'belong'} to ${owner}`;

const mapLineOwners = (ranges: StepRange[]) => {
  const owners = new Map<number, number[]>();
  for (const { step, range } of ranges)
    for (let line = range[0]; line <= range[1]; line += 1) owners.set(line, [...(owners.get(line) ?? []), step]);
  return owners;
};

const listOverlaps = (owners: Map<number, number[]>): string[] => {
  const shared = new Map<string, number[]>();
  for (const [line, steps] of owners) {
    if (steps.length < 2) continue;
    const pair = steps.map((step) => `step ${step + 1}`).join(' and ');
    shared.set(pair, [...(shared.get(pair) ?? []), line]);
  }
  return [...shared].map(([pair, lineNumbers]) => describeOwnership(lineNumbers, `both ${pair}`));
};

export function checkStepLines(subject: CodeLogicSubject): string[] {
  const ranges = listStepRanges(subject);
  const lineCount = subject.lines.length;
  const outside = ranges
    .filter(({ range }) => !isRangeInside(range, lineCount))
    .map(({ step, range }) => `step ${step + 1} claims ${describeRange(range)} of a ${lineCount}-line sample`);
  const owners = mapLineOwners(ranges);
  const uncovered = subject.lines.flatMap((text, index) =>
    text.trim().length > 0 && !owners.has(index + 1) ? [index + 1] : []
  );
  return [
    ...outside,
    ...listOverlaps(owners),
    ...(uncovered.length === 0 ? [] : [describeOwnership(uncovered, 'no step')])
  ];
}

export function checkBoundaries(subject: CodeLogicSubject, statements: CodeLogicStatement[]): string[] {
  return listStepRanges(subject).flatMap(({ step, range: [first, last] }) =>
    statements.flatMap((statement) => {
      const where = `the statement on ${describeRange([statement.start, statement.end])}`;
      if (statement.start < first && first <= statement.end)
        return [`step ${step + 1} starts at line ${first}, inside ${where}`];
      if (statement.start <= last && last < statement.end)
        return [`step ${step + 1} ends at line ${last}, inside ${where}`];
      return [];
    })
  );
}

const describeStepStatements = (subject: CodeLogicSubject, statements: CodeLogicStatement[]) => {
  const ranges = listStepRanges(subject);
  return subject.version.logic.steps.map((step, index) => {
    const owned = statements.filter((statement) =>
      ranges.some(
        (owner) => owner.step === index && owner.range[0] <= statement.start && statement.start <= owner.range[1]
      )
    );
    const isDefinition = owned.length > 0 && owned.every((statement) => statement.isDefinition);
    return { index, firstLine: owned[0]?.start, isFree: step.skippable === true || isDefinition };
  });
};

export function checkStepOrder(subject: CodeLogicSubject, statements: CodeLogicStatement[]): string[] {
  const problems: string[] = [];
  let previous: { index: number; firstLine: number } | undefined;
  for (const { index, firstLine, isFree } of describeStepStatements(subject, statements)) {
    if (isFree || firstLine === undefined) continue;
    if (previous !== undefined && firstLine < previous.firstLine)
      problems.push(`step ${index + 1} runs before step ${previous.index + 1}`);
    previous = { index, firstLine };
  }
  return problems;
}
