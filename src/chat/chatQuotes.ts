import { CHAT_QUOTE_LIMIT, QUOTE_MAX_LENGTH, QUOTE_NOTE_MAX_LENGTH } from '../../convex/lib/chatParts';
import { QUOTE_PART_TYPE, TOO_MANY_QUOTES_MESSAGE } from '../../convex/lib/chatParts';
import { showToast } from '../engine/toast';

import type { Attachment, AttachmentAdapter, CreateAttachment } from '@assistant-ui/react';
import type { ChatQuoteData } from '../../convex/lib/types';
import type { QuoteComposer } from '../types';

export const QUOTE_CONTENT_TYPE = 'application/x-deeply-quote';

const QUOTE_DATA_NAME = QUOTE_PART_TYPE.slice('data-'.length);

export function clampQuoteText(text: string): string {
  return text.trim().slice(0, QUOTE_MAX_LENGTH);
}

function buildQuoteAttachment(quote: ChatQuoteData): CreateAttachment {
  const quoteData: ChatQuoteData = {
    ...quote,
    text: clampQuoteText(quote.text),
    note: quote.note.trim().slice(0, QUOTE_NOTE_MAX_LENGTH)
  };
  return {
    type: 'document',
    name: 'Quote',
    contentType: QUOTE_CONTENT_TYPE,
    content: [{ type: 'data', name: QUOTE_DATA_NAME, data: quoteData }]
  };
}

export function readQuoteData(attachment: Attachment): ChatQuoteData | null {
  if (attachment.contentType !== QUOTE_CONTENT_TYPE) return null;
  const part = attachment.content?.find((candidate) => candidate.type === 'data');
  return part?.type === 'data' ? (part.data as ChatQuoteData) : null;
}

export function isQuoteAttachment(attachment: Attachment): boolean {
  return attachment.contentType === QUOTE_CONTENT_TYPE;
}

export function isImageAttachment(attachment: Attachment): boolean {
  return !isQuoteAttachment(attachment);
}

export async function addQuoteToComposer(composer: QuoteComposer, quote: ChatQuoteData): Promise<boolean> {
  const quoteCount = composer.getState().attachments.filter(isQuoteAttachment).length;
  if (quoteCount >= CHAT_QUOTE_LIMIT) {
    showToast(TOO_MANY_QUOTES_MESSAGE);
    return false;
  }
  await composer.addAttachment(buildQuoteAttachment(quote));
  return true;
}

export function acceptQuotes(adapter: AttachmentAdapter): AttachmentAdapter {
  return { ...adapter, accept: `${adapter.accept},${QUOTE_CONTENT_TYPE}` };
}

export function readQuoteSourceLabel(quote: ChatQuoteData): string {
  if (quote.origin === 'reply') return 'From the reply';
  const place = quote.origin === 'code' ? 'Code' : 'Course';
  return quote.label ? `${place} · ${quote.label}` : place;
}
