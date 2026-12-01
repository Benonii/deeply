import { readSubjectID } from './subjects';

import type { ModulePack } from '../../convex/lib/courseSchema';
import type { QuickCheckAnswerRow } from '../../convex/lib/types';
import type { AnswerResult } from '../types';

function hashText(text: string): string {
  let hash = 5381;
  for (const character of text) hash = (hash * 33 + (character.codePointAt(0) ?? 0)) >>> 0;
  return hash.toString(36);
}

export function readQuickCheckID(moduleId: string, question: string): string {
  return `check:${moduleId}/${hashText(question)}`;
}

export function listPackCheckIDs(pack: ModulePack): string[] {
  return pack.sections.flatMap((section) =>
    section.blocks.flatMap((block, index) =>
      block.type === 'check' ? [readSubjectID(block, `${pack.id}/${section.id}/${index}`)] : []
    )
  );
}

function readAnswerResult(answer: QuickCheckAnswerRow | undefined): AnswerResult {
  if (!answer) return null;
  return answer.isCorrect ? 'pass' : 'fail';
}

export function readCheckResults(checkIDs: string[], answers: Map<string, QuickCheckAnswerRow>): AnswerResult[] {
  return checkIDs.map((checkID) => readAnswerResult(answers.get(checkID)));
}

export function readAnsweredCheckResults(moduleId: string, answers: Map<string, QuickCheckAnswerRow>): AnswerResult[] {
  return [...answers.values()].filter((answer) => answer.moduleId === moduleId).map(readAnswerResult);
}
