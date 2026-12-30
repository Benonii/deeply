import { readInlineTokens } from './inlineTokens';

import type { InlineToken, TermNames } from './types';

export const NO_TERM_NAMES: TermNames = new Map();

const MARKDOWN_SPECIAL_CHARACTERS = /[\\`*_<[\]~&]/g;

export function escapeMarkdownText(text: string): string {
  return text.replace(MARKDOWN_SPECIAL_CHARACTERS, (character) => `\\${character}`);
}

function writeInlineToken(token: InlineToken, termNames: TermNames): string {
  switch (token.kind) {
    case 'term':
      return escapeMarkdownText(token.text === token.termId ? (termNames.get(token.termId) ?? token.text) : token.text);
    case 'code':
      return `\`${token.text}\``;
    case 'bold':
      return `**${writeInlineMarkdown(token.text, termNames)}**`;
    case 'emphasis':
      return `*${writeInlineMarkdown(token.text, termNames)}*`;
    case 'link':
      return `[${escapeMarkdownText(token.text)}](${token.href})`;
    case 'definition':
      return `${escapeMarkdownText(token.text)} (${escapeMarkdownText(token.definition)})`;
    case 'citation':
      return '';
    default:
      return escapeMarkdownText(token.text);
  }
}

export function writeInlineMarkdown(text: string, termNames: TermNames = NO_TERM_NAMES): string {
  return readInlineTokens(text)
    .map((token) => writeInlineToken(token, termNames))
    .join('')
    .trim();
}

export function joinListMarkdown(writtenEntries: string[], isOrdered: boolean): string {
  return writtenEntries.map((entry, index) => `${isOrdered ? `${index + 1}.` : '-'} ${entry}`).join('\n');
}
