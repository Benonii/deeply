import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkFieldFontSize, findGuardProblem, findImportantFontSizes, GUARD_FILE } from './checkFieldFontSize.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const guardStylesheet = readFileSync(new URL(`../${GUARD_FILE}`, import.meta.url), 'utf8');

test('the app stylesheets pass', () => {
  assert.deepEqual(checkFieldFontSize(root), []);
});

test('a stylesheet without the touch-screen rule fails, as before the zoom fix', () => {
  const withoutGuard = guardStylesheet.replace(/@media \(pointer: coarse\) \{[\s\S]*?\n\}\n/, '');
  assert.notEqual(withoutGuard, guardStylesheet);
  assert.match(findGuardProblem(withoutGuard) ?? '', /must keep/);
});

test('a guard that drops a field selector fails and names it', () => {
  const withoutTextarea = guardStylesheet.replace('  textarea,\n', '');
  assert.match(findGuardProblem(withoutTextarea) ?? '', /no longer covers textarea/);
});

test('an important font size elsewhere fails, the guard itself does not', () => {
  assert.deepEqual(findImportantFontSizes(GUARD_FILE, guardStylesheet), []);
  const problems = findImportantFontSizes('src/chat/chat.css', '.chat-input {\n  font-size: 15px !important;\n}\n');
  assert.deepEqual(
    problems.map(({ line }) => line),
    [2]
  );
});
