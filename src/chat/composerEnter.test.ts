import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isImeKeyPress, isSecondEnterOnBlankLine } from './composerEnter';

import type { ComposerEnterPress } from '../types';

const pressEnter = (text: string, overrides: Partial<ComposerEnterPress> = {}): ComposerEnterPress => ({
  key: 'Enter',
  hasModifier: false,
  isComposing: false,
  selection: { text, start: text.length, end: text.length },
  ...overrides
});

describe('isSecondEnterOnBlankLine', () => {
  it('leaves the first Enter after a line of text as a new line', () => {
    assert.equal(isSecondEnterOnBlankLine(pressEnter('What is HKDF?')), false);
  });

  it('sends when Enter lands on the empty line the first Enter made', () => {
    assert.equal(isSecondEnterOnBlankLine(pressEnter('What is HKDF?\n')), true);
  });

  it('sends when the empty last line holds only spaces', () => {
    assert.equal(isSecondEnterOnBlankLine(pressEnter('What is HKDF?\n  ')), true);
  });

  it('keeps a blank line in the middle of the text as a new line', () => {
    const text = 'First paragraph\n\nSecond paragraph';
    const press = pressEnter(text, { selection: { text, start: 16, end: 16 } });
    assert.equal(isSecondEnterOnBlankLine(press), false);
  });

  it('never sends while an input method is composing', () => {
    assert.equal(isSecondEnterOnBlankLine(pressEnter('漢字\n', { isComposing: true })), false);
  });

  it('leaves Shift+Enter and other modified Enters to insert a new line', () => {
    assert.equal(isSecondEnterOnBlankLine(pressEnter('What is HKDF?\n', { hasModifier: true })), false);
  });

  it('ignores keys other than Enter', () => {
    assert.equal(isSecondEnterOnBlankLine(pressEnter('What is HKDF?\n', { key: 'a' })), false);
  });

  it('does not send when text is selected', () => {
    const text = 'What is HKDF?\n';
    const press = pressEnter(text, { selection: { text, start: 0, end: text.length } });
    assert.equal(isSecondEnterOnBlankLine(press), false);
  });
});

describe('isImeKeyPress', () => {
  it('treats a composing key press as input method input', () => {
    assert.equal(isImeKeyPress({ isComposing: true, keyCode: 13 }), true);
  });

  it('treats the process key code some keyboards send as input method input', () => {
    assert.equal(isImeKeyPress({ isComposing: false, keyCode: 229 }), true);
  });

  it('treats a plain Enter as a real key press', () => {
    assert.equal(isImeKeyPress({ isComposing: false, keyCode: 13 }), false);
  });
});
