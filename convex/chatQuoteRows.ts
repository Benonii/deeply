import { readReplyStart } from './lib/chatQuotes';
import { readUserText } from './lib/chats';

import type { Doc, Id } from './_generated/dataModel';
import type { QueryCtx } from './_generated/server';
import type { ChatQuoteData } from './lib/types';

const QUOTED_REPLY_SEARCH_LIMIT = 200;

function isQuotedReply(row: Doc<'chatMessages'>, messageId: string): boolean {
  return row.role === 'assistant' && (row.clientMessageId === messageId || row._id === messageId);
}

async function listRecentReplies(context: QueryCtx, chatId: Id<'chats'>) {
  return context.db
    .query('chatMessages')
    .withIndex('by_chat', (indexRange) => indexRange.eq('chatId', chatId))
    .order('desc')
    .take(QUOTED_REPLY_SEARCH_LIMIT);
}

function attachReplyStart(quote: ChatQuoteData, rows: Doc<'chatMessages'>[]): ChatQuoteData {
  const { messageId } = quote;
  if (quote.origin !== 'reply' || !messageId) return quote;
  const reply = rows.find((row) => isQuotedReply(row, messageId));
  return reply ? { ...quote, replyStart: readReplyStart(readUserText(reply.parts)) } : quote;
}

export async function resolveQuotedReplies(
  context: QueryCtx,
  chatId: Id<'chats'>,
  quotes: ChatQuoteData[]
): Promise<ChatQuoteData[]> {
  if (!quotes.some((quote) => quote.origin === 'reply')) return quotes;
  const rows = await listRecentReplies(context, chatId);
  return quotes.map((quote) => attachReplyStart(quote, rows));
}
