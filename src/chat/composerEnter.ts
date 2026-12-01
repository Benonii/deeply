import type { ComposerEnterPress } from '../types';

const IME_PROCESS_KEY_CODE = 229;

const BLANK_LAST_LINE = /\n[ \t]*$/;

export function isImeKeyPress(event: { isComposing: boolean; keyCode: number }): boolean {
  return event.isComposing || event.keyCode === IME_PROCESS_KEY_CODE;
}

export function isSecondEnterOnBlankLine({ key, hasModifier, isComposing, selection }: ComposerEnterPress): boolean {
  if (key !== 'Enter' || hasModifier || isComposing) return false;
  const isCaretAtEnd = selection.start === selection.text.length && selection.end === selection.text.length;
  return isCaretAtEnd && BLANK_LAST_LINE.test(selection.text);
}
