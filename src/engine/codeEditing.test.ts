import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { breakLineWithIndent, indentLines, outdentLines } from './codeEditing';

import type { TextEdit, TextSelection } from '../types';

const applyEdit = (text: string, edit: TextEdit): string =>
  `${text.slice(0, edit.start)}${edit.text}${text.slice(edit.end)}`;

const LOOP = ['for item in items:', '    total += item', 'print(total)'].join('\n');

const selectAll = (text: string): TextSelection => ({ text, start: 0, end: text.length });

describe('code editing keys', () => {
  it('inserts four spaces at the caret on Tab', () => {
    const edit = indentLines({ text: 'print(1)', start: 0, end: 0 });
    assert.equal(applyEdit('print(1)', edit), '    print(1)');
    assert.equal(edit.selectionStart, 4);
    assert.equal(edit.selectionEnd, 4);
  });

  it('replaces a selection inside one line with four spaces on Tab', () => {
    const edit = indentLines({ text: 'a = 1', start: 1, end: 4 });
    assert.equal(applyEdit('a = 1', edit), 'a    1');
  });

  it('indents every selected line that has text on Tab', () => {
    const source = 'a = 1\n\nb = 2';
    const edit = indentLines(selectAll(source));
    assert.equal(applyEdit(source, edit), '    a = 1\n\n    b = 2');
    assert.equal(edit.selectionStart, 4);
    assert.equal(edit.selectionEnd, applyEdit(source, edit).length);
  });

  it('outdents the caret line by up to four spaces on Shift+Tab', () => {
    const edit = outdentLines({ text: LOOP, start: 25, end: 25 });
    assert.ok(edit);
    assert.equal(applyEdit(LOOP, edit), 'for item in items:\ntotal += item\nprint(total)');
    assert.equal(edit.selectionStart, 21);
  });

  it('outdents only the spaces a line has', () => {
    const source = '  x = 1';
    const edit = outdentLines({ text: source, start: 7, end: 7 });
    assert.ok(edit);
    assert.equal(applyEdit(source, edit), 'x = 1');
    assert.equal(edit.selectionStart, 5);
  });

  it('outdents every selected line and skips a line the selection only touches at its start', () => {
    const source = '    a\n        b\n    c';
    const edit = outdentLines({ text: source, start: 0, end: source.indexOf('c') - 4 });
    assert.ok(edit);
    assert.equal(applyEdit(source, edit), 'a\n    b\n    c');
  });

  it('does nothing on Shift+Tab when no line is indented', () => {
    assert.equal(outdentLines({ text: 'print(1)', start: 3, end: 3 }), null);
  });

  it('keeps the current indentation on Enter', () => {
    const caret = LOOP.indexOf('\nprint');
    const edit = breakLineWithIndent({ text: LOOP, start: caret, end: caret });
    assert.equal(edit.text, '\n    ');
    assert.equal(edit.selectionStart, caret + 5);
  });

  it('keeps only the indentation before the caret on Enter', () => {
    const edit = breakLineWithIndent({ text: '    x', start: 2, end: 2 });
    assert.equal(edit.text, '\n  ');
  });
});
