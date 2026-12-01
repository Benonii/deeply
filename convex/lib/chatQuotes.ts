import { chatQuotePart } from '../chat/validators';
import { CHAT_QUOTE_LIMIT, QUOTE_PART_TYPE, TOO_MANY_QUOTES_MESSAGE } from './chatParts';
import { parseDefinitionMark, TERM_MARK } from './lessonMarks';

import type { ChatQuoteData, QuoteReading } from './types';

export const UNREADABLE_QUOTE_MESSAGE = 'A quoted passage could not be read. Remove it and quote it again.';

const REPLY_START_LENGTH = 80;

function isQuotePartShape(part: unknown): boolean {
  return typeof part === 'object' && part !== null && (part as { type?: unknown }).type === QUOTE_PART_TYPE;
}

export function readQuotes(parts: unknown[]): QuoteReading {
  const quoteParts = parts.filter(isQuotePartShape);
  if (quoteParts.length > CHAT_QUOTE_LIMIT) return { kind: 'rejected', message: TOO_MANY_QUOTES_MESSAGE };
  const quotes: ChatQuoteData[] = [];
  for (const part of quoteParts) {
    const parsed = chatQuotePart.safeParse(part);
    if (!parsed.success) return { kind: 'rejected', message: UNREADABLE_QUOTE_MESSAGE };
    quotes.push(parsed.data.data);
  }
  return { kind: 'read', quotes };
}

export function isCourseQuote(quote: ChatQuoteData): boolean {
  return quote.origin !== 'reply';
}

export function readTurnTitleText(text: string, quotes: ChatQuoteData[]): string {
  const [firstQuote] = quotes;
  return [text, firstQuote?.note, firstQuote?.text].find((candidate) => candidate?.trim()) ?? '';
}

function readMarkDisplay(mark: string, id: string, display: string | undefined): string {
  return parseDefinitionMark(mark)?.display ?? display ?? id;
}

export function readReplyStart(replyText: string): string {
  const plain = replyText.replace(TERM_MARK, readMarkDisplay).replace(/[`*#>]/g, '');
  const flat = plain.replace(/\s+/g, ' ').trim();
  return flat.length > REPLY_START_LENGTH ? `${flat.slice(0, REPLY_START_LENGTH).trimEnd()}…` : flat;
}

function describeQuoteSource(quote: Partial<ChatQuoteData>): string {
  if (quote.origin === 'reply') {
    return quote.replyStart
      ? `They quoted this from your earlier reply that starts "${quote.replyStart}":`
      : 'They quoted this from one of your earlier replies:';
  }
  const label = quote.label ? ` (${quote.label})` : '';
  if (quote.origin === 'code') return `They quoted this code from the course${label}:`;
  if (quote.origin === 'course') return `They quoted this from the course${label}:`;
  return '';
}

function formatQuotedText(quote: Partial<ChatQuoteData>): string {
  const text = quote.text ?? '';
  if (quote.origin === 'code') return `\`\`\`\n${text}\n\`\`\``;
  return text
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n');
}

export function formatQuoteForModel(quote: Partial<ChatQuoteData>): string {
  const note = quote.note?.trim() ? `Their note on this passage: ${quote.note.trim()}` : '';
  return [describeQuoteSource(quote), formatQuotedText(quote), note].filter((line) => line.length > 0).join('\n');
}
