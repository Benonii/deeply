import type { TextEdit, TextSelection } from '../types';

const INDENT = '    ';

const findLineStart = (value: string, index: number): number => value.lastIndexOf('\n', index - 1) + 1;

const findLineEnd = (value: string, index: number): number => {
  const newlineIndex = value.indexOf('\n', index);
  return newlineIndex === -1 ? value.length : newlineIndex;
};

const readSelectedLines = ({ value, start, end }: TextSelection) => {
  const lastIndex = end > start && value[end - 1] === '\n' ? end - 1 : end;
  const blockStart = findLineStart(value, start);
  const blockEnd = findLineEnd(value, lastIndex);
  return { blockStart, blockEnd, lines: value.slice(blockStart, blockEnd).split('\n') };
};

const countRemovableIndent = (line: string): number => {
  if (line.startsWith('\t')) return 1;
  return Math.min(line.search(/[^ ]|$/), INDENT.length);
};

export const indentLines = (selection: TextSelection): TextEdit => {
  const { start, end, value } = selection;
  if (!value.slice(start, end).includes('\n')) {
    const caret = start + INDENT.length;
    return { start, end, text: INDENT, selectionStart: caret, selectionEnd: caret };
  }
  const { blockStart, blockEnd, lines } = readSelectedLines(selection);
  const indentedLines = lines.map((line) => (line.length > 0 ? `${INDENT}${line}` : line));
  const firstShift = lines[0].length > 0 ? INDENT.length : 0;
  const totalShift = indentedLines.join('\n').length - (blockEnd - blockStart);
  return {
    start: blockStart,
    end: blockEnd,
    text: indentedLines.join('\n'),
    selectionStart: start + firstShift,
    selectionEnd: end + totalShift
  };
};

export const outdentLines = (selection: TextSelection): TextEdit | null => {
  const { start, end } = selection;
  const { blockStart, blockEnd, lines } = readSelectedLines(selection);
  const removedCounts = lines.map(countRemovableIndent);
  const totalRemoved = removedCounts.reduce((sum, count) => sum + count, 0);
  if (totalRemoved === 0) return null;
  const outdentedLines = lines.map((line, index) => line.slice(removedCounts[index]));
  const selectionStart = Math.max(blockStart, start - removedCounts[0]);
  return {
    start: blockStart,
    end: blockEnd,
    text: outdentedLines.join('\n'),
    selectionStart,
    selectionEnd: Math.max(selectionStart, end - totalRemoved)
  };
};

export const breakLineWithIndent = ({ value, start, end }: TextSelection): TextEdit => {
  const lineStart = findLineStart(value, start);
  const indentation = value.slice(lineStart, start).match(/^[ \t]*/)?.[0] ?? '';
  const caret = start + 1 + indentation.length;
  return { start, end, text: `\n${indentation}`, selectionStart: caret, selectionEnd: caret };
};
