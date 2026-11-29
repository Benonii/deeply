import { useMemo, useRef } from 'react';
import type { KeyboardEvent } from 'react';

import { breakLineWithIndent, indentLines, outdentLines } from './codeEditing';
import { highlight } from './highlight';

import type { TextEdit } from '../types';

interface CodeEditorProps {
  value: string;
  lang: string;
  label: string;
  rows: number;
  onChange: (value: string) => void;
  onRun: () => void;
}

const applyEdit = (textarea: HTMLTextAreaElement, edit: TextEdit) => {
  textarea.setSelectionRange(edit.start, edit.end);
  const isInserted = edit.text.length > 0 && document.execCommand('insertText', false, edit.text);
  if (!isInserted) {
    textarea.setRangeText(edit.text, edit.start, edit.end);
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  }
  textarea.setSelectionRange(edit.selectionStart, edit.selectionEnd);
};

const copyScroll = (source: HTMLElement, target: HTMLElement | null) => {
  if (!target) return;
  target.scrollTop = source.scrollTop;
  target.scrollLeft = source.scrollLeft;
};

const readKeyEdit = (event: KeyboardEvent<HTMLTextAreaElement>): TextEdit | null => {
  const textarea = event.currentTarget;
  const selection = { value: textarea.value, start: textarea.selectionStart, end: textarea.selectionEnd };
  if (event.key === 'Tab') return event.shiftKey ? outdentLines(selection) : indentLines(selection);
  return breakLineWithIndent(selection);
};

const isEditingKey = (event: KeyboardEvent<HTMLTextAreaElement>): boolean => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return false;
  return event.key === 'Tab' || (event.key === 'Enter' && !event.shiftKey);
};

export const CodeEditor = ({ value, lang, label, rows, onChange, onRun }: CodeEditorProps) => {
  const highlightReference = useRef<HTMLPreElement>(null);
  const textareaReference = useRef<HTMLTextAreaElement>(null);
  const isTabReleased = useRef(false);
  const highlighted = useMemo(() => highlight(value, lang), [value, lang]);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      onRun();
      return;
    }
    const isReleased = isTabReleased.current;
    isTabReleased.current = event.key === 'Escape';
    if (!isEditingKey(event) || (isReleased && event.key === 'Tab')) return;
    event.preventDefault();
    const edit = readKeyEdit(event);
    if (edit) applyEdit(event.currentTarget, edit);
  };

  return (
    <div className="runner-editor">
      <pre
        className="runner-highlight"
        ref={highlightReference}
        aria-hidden="true"
        onScroll={(event) => copyScroll(event.currentTarget, textareaReference.current)}
      >
        <code>
          {highlighted}
          {'\n'}
        </code>
      </pre>
      <textarea
        className="runner-code"
        ref={textareaReference}
        value={value}
        rows={rows}
        wrap="off"
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="off"
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          isTabReleased.current = false;
        }}
        onScroll={(event) => copyScroll(event.currentTarget, highlightReference.current)}
      />
    </div>
  );
};
