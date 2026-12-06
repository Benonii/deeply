import { describeRange } from '../../convex/checks/codeLogic/lines';
import { readLanguageEntry } from '../../convex/lib/codeLogicRun';

import type { CodeLogic } from '../../convex/lib/courseSchema';
import type { CodeLineRow, CodeLogicStep, CodeView } from '../types';
import type { CodeViewChoice } from '../types';

export const CODE_VIEW_LABELS: Record<CodeView, string> = { logic: 'Logic', diagram: 'Diagram', code: 'Code' };

const MINIMUM_MESSAGES_FOR_DIAGRAM = 3;

export function listCodeViews(logic: CodeLogic | undefined): CodeView[] {
  if (logic === undefined) return ['code'];
  return logic.diagram === undefined ? ['logic', 'code'] : ['logic', 'diagram', 'code'];
}

const isOfferedView = (views: CodeView[], candidate: string | null): candidate is CodeView =>
  views.some((view) => view === candidate);

export function chooseCodeView({ views, rememberedView, logic }: CodeViewChoice): CodeView {
  if (isOfferedView(views, rememberedView)) return rememberedView;
  if (!views.includes('logic')) return 'code';
  const messageCount = logic?.diagram?.messages.length ?? 0;
  return views.includes('diagram') && messageCount >= MINIMUM_MESSAGES_FOR_DIAGRAM ? 'diagram' : 'logic';
}

export function readStepRanges(step: CodeLogicStep, language: string): [number, number][] {
  return readLanguageEntry(step.lines, language) ?? [];
}

export function describeStepLines(step: CodeLogicStep, language: string): string {
  return readStepRanges(step, language).map(describeRange).join(', ');
}

export function numberSteps(steps: CodeLogicStep[]): (number | null)[] {
  let count = 0;
  return steps.map((step) => {
    if (step.skippable) return null;
    count += 1;
    return count;
  });
}

export function mapLinesToSteps(steps: CodeLogicStep[], language: string, lineCount: number): (number | null)[] {
  const lineSteps: (number | null)[] = Array.from({ length: lineCount }, () => null);
  steps.forEach((step, stepIndex) => {
    for (const [first, last] of readStepRanges(step, language))
      for (let line = Math.max(first, 1); line <= Math.min(last, lineCount); line += 1)
        lineSteps[line - 1] ??= stepIndex;
  });
  return lineSteps;
}

export function listCodeLineRows(lineSteps: (number | null)[], foldedSteps: ReadonlySet<number>): CodeLineRow[] {
  const rows: CodeLineRow[] = [];
  lineSteps.forEach((step, index) => {
    const number = index + 1;
    const previous = rows.at(-1);
    if (step === null || !foldedSteps.has(step)) {
      rows.push({ kind: 'line', number, step });
      return;
    }
    if (previous?.kind === 'fold' && previous.step === step && previous.last === number - 1) previous.last = number;
    else rows.push({ kind: 'fold', step, first: number, last: number });
  });
  return rows;
}

export function findNextStep(steps: CodeLogicStep[], step: number | null): number | null {
  if (step === null)
    return Math.max(
      steps.findIndex((candidate) => !candidate.skippable),
      0
    );
  return step + 1 < steps.length ? step + 1 : null;
}

export function findPreviousStep(step: number | null): number | null {
  return step === null || step === 0 ? null : step - 1;
}

export function findNextListedStep(listedSteps: number[], step: number | null): number | null {
  return listedSteps.find((candidate) => step === null || candidate > step) ?? null;
}

export function findPreviousListedStep(listedSteps: number[], step: number | null): number | null {
  if (step === null) return null;
  return listedSteps.filter((candidate) => candidate < step).at(-1) ?? null;
}

export function describeStepPosition(stepNumbers: (number | null)[], step: number | null): string {
  const total = stepNumbers.filter((number) => number !== null).length;
  if (step === null) return `${total} steps`;
  const number = stepNumbers[step];
  return number === null ? 'Can skip' : `Step ${number} of ${total}`;
}
