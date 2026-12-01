import { useEffect, useState } from 'react';

import type { RefObject } from 'react';
import type { AskSelection } from '../types';

const MAXIMUM_QUOTE_LENGTH = 1200;
const SKIP_SELECTION_INSIDE = 'input, .copyable-bar, .simp-menu, .code-actions, .runner-out';
const CODE_SELECTION_INSIDE = 'pre, .runner-editor, .cd-code';
const CODE_TITLE_SELECTOR = '.code-title, .cd-title';

function readCodeLabel(selectedElement: Element): string {
  return selectedElement.closest('figure, .cd-body')?.querySelector(CODE_TITLE_SELECTOR)?.textContent?.trim() ?? '';
}

function readSelectedText(selectedText: string, isCode: boolean): string {
  const text = isCode ? selectedText.replace(/\s+$/, '') : selectedText.replace(/\s+/g, ' ').trim();
  return text.slice(0, MAXIMUM_QUOTE_LENGTH);
}

function buildAskSelection(
  selectedElement: Element,
  selectedText: string,
  box: { top: number; left: number }
): AskSelection {
  const isCode = selectedElement.closest(CODE_SELECTION_INSIDE) !== null;
  return {
    quote: readSelectedText(selectedText, isCode),
    isCode,
    label: isCode ? readCodeLabel(selectedElement) : '',
    sectionId: selectedElement.closest('section.section')?.id ?? '',
    top: box.top,
    left: box.left
  };
}

function readEditorCaretTop(editor: HTMLTextAreaElement): number {
  const style = getComputedStyle(editor);
  const lineHeight = Number.parseFloat(style.lineHeight);
  const lineIndex = editor.value.slice(0, editor.selectionStart).split('\n').length - 1;
  const box = editor.getBoundingClientRect();
  return box.top + Number.parseFloat(style.paddingTop) + lineIndex * lineHeight - editor.scrollTop;
}

function readEditorSelection(prose: HTMLElement): AskSelection | null {
  const editor = document.activeElement;
  if (!(editor instanceof HTMLTextAreaElement) || !prose.contains(editor)) return null;
  const selectedText = editor.value.slice(editor.selectionStart, editor.selectionEnd);
  if (selectedText.trim().length === 0) return null;
  const box = editor.getBoundingClientRect();
  return buildAskSelection(editor, selectedText, { top: readEditorCaretTop(editor), left: box.left + box.width / 2 });
}

function readProseSelection(prose: HTMLElement | null): AskSelection | null {
  if (!prose) return null;
  const editorSelection = readEditorSelection(prose);
  if (editorSelection) return editorSelection;
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
  const selectedText = selection.toString();
  if (selectedText.trim().length === 0) return null;
  const range = selection.getRangeAt(0);
  const container = range.commonAncestorContainer;
  const selectedElement = container instanceof Element ? container : container.parentElement;
  if (!selectedElement || !prose.contains(selectedElement) || selectedElement.closest(SKIP_SELECTION_INSIDE))
    return null;
  const box = range.getBoundingClientRect();
  if (box.width === 0 && box.height === 0) return null;
  return buildAskSelection(selectedElement, selectedText, { top: box.top, left: box.left + box.width / 2 });
}

export function useProseSelection(proseReference: RefObject<HTMLElement | null>): AskSelection | null {
  const [selection, setSelection] = useState<AskSelection | null>(null);
  useEffect(() => {
    const read = () => setSelection(readProseSelection(proseReference.current));
    document.addEventListener('selectionchange', read);
    document.addEventListener('select', read, true);
    window.addEventListener('scroll', read, { passive: true });
    window.addEventListener('resize', read);
    return () => {
      document.removeEventListener('selectionchange', read);
      document.removeEventListener('select', read, true);
      window.removeEventListener('scroll', read);
      window.removeEventListener('resize', read);
    };
  }, [proseReference]);
  return selection;
}

export function formatWait(milliseconds: number): string {
  const minutes = Math.ceil(milliseconds / 60000);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.ceil(minutes / 60);
  return hours === 1 ? 'an hour' : `${hours} hours`;
}
