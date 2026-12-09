import { readLanguageEntry } from '../../convex/lib/codeLogicRun';
import { findNextStep } from './codeViews';

import type { CodeLogic } from '../../convex/lib/courseSchema';
import type { CodeDiagram, CodeDiagramMessage } from '../../convex/lib/types';
import type { CodeDiagramStep, CodeLogicStep } from '../types';

export function listDiagramSteps(logic: CodeLogic, diagram: CodeDiagram): CodeDiagramStep[] {
  return logic.steps.map((_, step) => ({
    step,
    messages: diagram.messages.filter((message) => message.step === step + 1)
  }));
}

export function findShownDiagramStep(steps: CodeLogicStep[], pickedStep: number | null): number {
  return pickedStep !== null && pickedStep < steps.length ? pickedStep : (findNextStep(steps, null) ?? 0);
}

export function readMessageRange(message: CodeDiagramMessage, language: string): [number, number] | undefined {
  return readLanguageEntry(message.lines, language);
}

export function describeParty(identifier: string): string {
  return identifier === '<module>' ? 'top-level code' : identifier;
}
