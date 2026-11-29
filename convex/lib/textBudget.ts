import type { FittedText } from './types';

export const CHARACTERS_PER_TOKEN = 4;

export const TRIMMED_MARK = '[trimmed]';

export function readTokenBudget(tokens: number): number {
  return tokens * CHARACTERS_PER_TOKEN;
}

export function fitText(text: string, limit: number): FittedText {
  if (text.length <= limit) return { text, isTrimmed: false };
  const room = Math.max(0, limit - TRIMMED_MARK.length - 1);
  const cut = text.slice(0, room);
  const lineEnd = cut.lastIndexOf('\n');
  const kept = lineEnd > room / 2 ? cut.slice(0, lineEnd) : cut;
  return { text: `${kept}\n${TRIMMED_MARK}`, isTrimmed: true };
}

export function wrapInTag(tag: string, body: string, attributes = ''): string {
  return `<${tag}${attributes ? ` ${attributes}` : ''}>\n${body}\n</${tag}>`;
}
