import { v } from 'convex/values';

import { query } from './_generated/server';
import { listRecentMessages, loadChatForOwner, readOwnerId } from './chats';

import type { UIMessage } from 'ai';

const LATEST_MESSAGE_LIMIT = 40;

export const listLatest = query({
  args: { chatId: v.string() },
  handler: async (context, { chatId }): Promise<UIMessage[]> => {
    const ownerId = await readOwnerId(context);
    const chat = ownerId ? await loadChatForOwner(context, ownerId, chatId) : null;
    if (!chat) return [];
    return listRecentMessages(context, chat._id, LATEST_MESSAGE_LIMIT);
  }
});
