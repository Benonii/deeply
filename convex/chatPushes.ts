import { v } from 'convex/values';

import { internalMutation, query } from './_generated/server';
import { saveMessage } from './chats';

export const postAssistantMessage = internalMutation({
  args: { chatId: v.id('chats'), parts: v.array(v.any()), clientMessageId: v.optional(v.string()) },
  handler: async (context, { chatId, parts, clientMessageId }): Promise<void> => {
    if (!(await context.db.get(chatId)) || parts.length === 0) return;
    await saveMessage(context, chatId, { role: 'assistant', parts, clientMessageId });
  }
});

export const listPushed = query({
  args: { chatId: v.string() },
  handler: async (): Promise<never[]> => []
});
