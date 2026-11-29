import { v } from 'convex/values';

import { internalMutation, query } from './_generated/server';
import { listRecentMessages, loadChatForOwner, readOwnerId, saveMessage } from './chats';
import { isPushedMessage } from './lib/chatHistory';

import type { UIMessage } from 'ai';

const PUSHED_SCAN_LIMIT = 40;

export const postAssistantMessage = internalMutation({
  args: { chatId: v.id('chats'), parts: v.array(v.any()) },
  handler: async (context, { chatId, parts }): Promise<void> => {
    if (!(await context.db.get(chatId)) || parts.length === 0) return;
    await saveMessage(context, chatId, { role: 'assistant', parts });
  }
});

export const listPushed = query({
  args: { chatId: v.string() },
  handler: async (context, { chatId }): Promise<UIMessage[]> => {
    const ownerId = await readOwnerId(context);
    const chat = ownerId ? await loadChatForOwner(context, ownerId, chatId) : null;
    if (!chat) return [];
    const recent = await listRecentMessages(context, chat._id, PUSHED_SCAN_LIMIT);
    return recent.filter((message) => isPushedMessage(message.parts));
  }
});
