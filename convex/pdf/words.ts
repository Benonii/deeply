import type { PageWord } from './types';

const WORD = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{L}\p{M}]{3,}|\d+(?:[.,]\d+)*/gu;

const LINE_BREAK_HYPHEN = /([\p{Ll}])[-\u00AD]\n(?=[\p{Ll}])/gu;

const THOUSANDS_COMMA = /(\d),(?=\d{3}(?!\d))/g;

const LATEX_COMMAND = /\\(?!(?:log|exp|sin|cos|tan|max|min|lim|det|sup|inf)\b)[a-zA-Z]+/g;

const TABLE_LINE = /^\s*\|/;

export function normalizePageText(text: string): string {
  return text.normalize('NFKC').replace(THOUSANDS_COMMA, '$1');
}

export function joinPageLines(lines: string[]): string {
  return normalizePageText(lines.join('\n')).replace(LINE_BREAK_HYPHEN, '$1');
}

export function removeLatexCommands(text: string): string {
  return text.replace(LATEX_COMMAND, ' ');
}

export function isTableLine(line: string): boolean {
  return TABLE_LINE.test(line);
}

export function listWords(text: string): PageWord[] {
  return [...text.matchAll(WORD)].map((match) => ({
    word: match[0].toLowerCase(),
    start: match.index,
    end: match.index + match[0].length
  }));
}

export function listWordPairs(words: PageWord[]): Set<string> {
  return new Set(words.slice(1).map((pageWord, index) => `${words[index].word} ${pageWord.word}`));
}

export function compactText(text: string): string {
  return normalizePageText(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]/gu, '');
}
