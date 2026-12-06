import { readLanguageEntry } from '../../convex/lib/codeLogicRun';

import type { CodeLogic } from '../../convex/lib/courseSchema';
import type { CodeDiagram, CodeDiagramMessage } from '../../convex/lib/types';
import type { CodeDiagramStep } from '../types';

export function listDiagramSteps(logic: CodeLogic, diagram: CodeDiagram): CodeDiagramStep[] {
  return logic.steps.flatMap((_, step) => {
    const messages = diagram.messages.filter((message) => message.step === step + 1);
    return messages.length === 0 ? [] : [{ step, messages }];
  });
}

export function findShownDiagramStep(diagramSteps: CodeDiagramStep[], pickedStep: number | null): number {
  const isListed = diagramSteps.some((diagramStep) => diagramStep.step === pickedStep);
  return isListed && pickedStep !== null ? pickedStep : (diagramSteps[0]?.step ?? 0);
}

export function readMessageRange(message: CodeDiagramMessage, language: string): [number, number] | undefined {
  return readLanguageEntry(message.lines, language);
}

export function describeParty(identifier: string): string {
  return identifier === '<module>' ? 'top-level code' : identifier;
}
