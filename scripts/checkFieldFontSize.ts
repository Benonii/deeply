import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const GUARD_FILE = 'src/engine/styles.css';
export const GUARD_SELECTORS = ['input', 'textarea', 'select', '[contenteditable]', '.chat-input'];

export interface FieldFontProblem {
  file: string;
  line: number;
  problem: string;
}

const GUARD_RULE =
  /@media\s*\(pointer:\s*coarse\)\s*\{\s*([^{}]+)\{\s*font-size:\s*max\(16px,\s*1em\)\s*!important;?\s*\}/;
const IMPORTANT_FONT_SIZE = /\bfont(-size)?\s*:[^;{}]*!important/g;

export function findGuardProblem(guardStylesheet: string): string | undefined {
  const match = GUARD_RULE.exec(guardStylesheet);
  if (match === null) {
    return `${GUARD_FILE} must keep "@media (pointer: coarse) { ${GUARD_SELECTORS.join(', ')} { font-size: max(16px, 1em) !important; } }". iOS zooms the page when a focused field's text is under 16px.`;
  }
  const guardedSelectors = match[1].split(',').map((selector) => selector.trim());
  const missingSelectors = GUARD_SELECTORS.filter((selector) => !guardedSelectors.includes(selector));
  if (missingSelectors.length > 0) {
    return `The touch-screen 16px field rule in ${GUARD_FILE} no longer covers ${missingSelectors.join(', ')}. Add them back to its selector list.`;
  }
  return undefined;
}

export function findImportantFontSizes(file: string, stylesheet: string): FieldFontProblem[] {
  const guardMatch = file === GUARD_FILE ? GUARD_RULE.exec(stylesheet) : null;
  const problems: FieldFontProblem[] = [];
  for (const match of stylesheet.matchAll(IMPORTANT_FONT_SIZE)) {
    const insideGuard =
      guardMatch !== null && match.index >= guardMatch.index && match.index < guardMatch.index + guardMatch[0].length;
    if (insideGuard) continue;
    problems.push({
      file,
      line: stylesheet.slice(0, match.index).split('\n').length,
      problem: `"${match[0]}" can override the touch-screen 16px field rule in ${GUARD_FILE} and bring back iOS zoom on focus. Drop !important.`
    });
  }
  return problems;
}

function listStylesheets(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) return listStylesheets(path);
    return path.endsWith('.css') ? [path] : [];
  });
}

export function checkFieldFontSize(root: string): FieldFontProblem[] {
  const problems: FieldFontProblem[] = [];
  const guardProblem = findGuardProblem(readFileSync(join(root, GUARD_FILE), 'utf8'));
  if (guardProblem !== undefined) problems.push({ file: GUARD_FILE, line: 1, problem: guardProblem });
  for (const path of listStylesheets(join(root, 'src'))) {
    problems.push(...findImportantFontSizes(relative(root, path), readFileSync(path, 'utf8')));
  }
  return problems;
}

function main() {
  const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const problems = checkFieldFontSize(root);
  for (const { file, line, problem } of problems) console.error(`${file}:${line} ${problem}`);
  if (problems.length > 0) process.exit(1);
  console.log('Text fields stay at 16px or more on touch screens.');
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
