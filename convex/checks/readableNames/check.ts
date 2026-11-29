import { findNameProblem } from '../../lib/readableNames';
import { listCodeBlocks } from '../moduleText';
import { findDeclaredNames, type NameLanguage } from './declaredNames';
import { readableNamesRule } from './prompt';
import { readableNamesThresholds } from './thresholds';
import type { CheckInput, CheckModule, CheckOutcome, CheckProblem } from '../types';

export interface UnreadableName {
  name: string;
  line: number;
  problem: string;
}

export function detectLanguage(lang: string): NameLanguage | null {
  const normalized = lang.trim().toLowerCase();
  if (readableNamesThresholds.languagesWithoutNames.includes(normalized)) return null;
  for (const [language, aliases] of Object.entries(readableNamesThresholds.languages))
    if (aliases.includes(normalized)) return language as NameLanguage;
  return 'generic';
}

function isRequiredByLanguage(name: string, language: NameLanguage): boolean {
  if (language === 'python' && /^__\w+__$/.test(name)) return true;
  return readableNamesThresholds.namesRequiredByLanguage[language].includes(name);
}

export function findUnreadableNames(code: string, lang: string): UnreadableName[] {
  const language = detectLanguage(lang);
  if (language === null) return [];
  return findDeclaredNames(code, language).flatMap(({ name, line }) => {
    if (isRequiredByLanguage(name, language)) return [];
    const problem = findNameProblem(name);
    return problem === null ? [] : [{ name, line, problem }];
  });
}

function checkReadableNames({ pack }: CheckInput): CheckOutcome {
  const problems: CheckProblem[] = [];
  const notes: string[] = [];
  for (const block of listCodeBlocks(pack)) {
    const unreadable = findUnreadableNames(block.code, block.lang);
    if (unreadable.length === 0) continue;
    for (const { line, problem } of unreadable)
      problems.push({ where: block.where, message: `code block ${block.position} line ${line}: ${problem}` });
    const limit = readableNamesThresholds.namesInFixNote;
    const listed = unreadable.slice(0, limit).map(({ name, problem }) => `rename ${name} (${problem})`);
    const more = unreadable.length > limit ? `; and ${unreadable.length - limit} more names like these` : '';
    notes.push(
      `in code block ${block.position} (${block.where}), name each value for what it represents: ${listed.join('; ')}${more}`
    );
  }
  return { pass: problems.length === 0, problems, fixNote: notes.join('; ') };
}

export const readableNamesCheck: CheckModule = {
  checkId: 'readable-names',
  version: '1.0.0',
  stage: 'code',
  prompt: readableNamesRule,
  run: checkReadableNames
};
