import { normalizeLanguage } from './codeVersions';
import { TOP_LEVEL_PARTY } from './courseSchema';

import type { CodeLogicPlan, CodeLogicRunReport, CodeLogicVersion } from './types';

export const STEP_MARKER = '@@deeply-logic-step ';

export const REPORT_MARKER = '@@deeply-logic-report@@';

export function normalizeIdentifier(identifier: string): string {
  return identifier.toLowerCase().replaceAll('_', '');
}

export function readLanguageEntry<Value>(
  entries: Record<string, Value> | undefined,
  language: string
): Value | undefined {
  const wanted = normalizeLanguage(language);
  const key = Object.keys(entries ?? {}).find((candidate) => normalizeLanguage(candidate) === wanted);
  return key === undefined ? undefined : entries?.[key];
}

export function buildCodeLogicPlan({ code, language, logic }: CodeLogicVersion): CodeLogicPlan {
  return {
    code,
    steps: logic.steps.map((step) => ({
      lines: readLanguageEntry(step.lines, language) ?? [],
      holds: (step.holds ?? []).flatMap((hold, position) => {
        const check = readLanguageEntry(hold.check, language);
        return check === undefined ? [] : [{ position, check }];
      })
    })),
    parties: (logic.diagram?.parties ?? []).map((party) => ({
      id: party.id,
      identifier: party.identifier,
      isTopLevel: party.identifier === TOP_LEVEL_PARTY
    }))
  };
}

const readStepNumber = (line: string): number | null | undefined => {
  if (!line.startsWith(STEP_MARKER)) return undefined;
  const step = Number(line.slice(STEP_MARKER.length));
  return Number.isInteger(step) ? step : null;
};

export function readTracedOutput(stdout: string, stepCount: number) {
  const stepPrints = Array.from({ length: stepCount }, () => '');
  let report: CodeLogicRunReport | undefined;
  let step: number | null = null;
  for (const line of stdout.split('\n')) {
    const marked = readStepNumber(line);
    if (marked !== undefined) {
      step = marked;
      continue;
    }
    if (line.startsWith(REPORT_MARKER)) {
      report = JSON.parse(line.slice(REPORT_MARKER.length));
      continue;
    }
    if (step !== null && step < stepCount) stepPrints[step] += `${line}\n`;
  }
  return { stepPrints, report };
}
