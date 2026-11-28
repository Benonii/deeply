import { v } from 'convex/values';

import { internalMutation, query } from './_generated/server';
import { currentUser } from './auth';
import { readChatTitle, readOwnedChat, toUIMessage } from './lib/chats';

import type { UIMessage } from 'ai';
import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import type { ChatSummary, ChatTurn, ChatWithMessages } from './lib/types';

const CHAT_LIST_LIMIT = 50;

const SHOWN_MESSAGE_LIMIT = 200;

const MODEL_HISTORY_LIMIT = 40;

export async function loadChatForOwner(
  context: QueryCtx,
  ownerId: string,
  chatId: string
): Promise<Doc<'chats'> | null> {
  const id = context.db.normalizeId('chats', chatId);
  if (!id) return null;
  return readOwnedChat(await context.db.get(id), ownerId);
}

export function insertChat(context: MutationCtx, ownerId: string, title: string): Promise<Id<'chats'>> {
  return context.db.insert('chats', { ownerId, title: readChatTitle(title), updatedAt: Date.now() });
}

async function listRecentMessages(context: QueryCtx, chatId: Id<'chats'>, limit: number): Promise<UIMessage[]> {
  const rows = await context.db
    .query('chatMessages')
    .withIndex('by_chat', (indexRange) => indexRange.eq('chatId', chatId))
    .order('desc')
    .take(limit);
  return rows.reverse().map(toUIMessage);
}

function toChatSummary(chat: Doc<'chats'>): ChatSummary {
  return {
    id: chat._id,
    title: chat.title,
    courseId: chat.courseId ?? null,
    requestId: chat.requestId ?? null,
    updatedAt: chat.updatedAt
  };
}

async function saveMessage(context: MutationCtx, chatId: Id<'chats'>, message: Pick<UIMessage, 'role' | 'parts'>) {
  const now = Date.now();
  if (message.role === 'system') return;
  await context.db.insert('chatMessages', { chatId, role: message.role, parts: message.parts, createdAt: now });
  await context.db.patch(chatId, { updatedAt: now });
}

async function openChatForTurn(context: MutationCtx, ownerId: string, chatId: string | undefined, text: string) {
  if (chatId === undefined) return insertChat(context, ownerId, text);
  const chat = await loadChatForOwner(context, ownerId, chatId);
  return chat?._id ?? null;
}

export const mine = query({
  args: {},
  handler: async (context): Promise<ChatSummary[]> => {
    const user = await currentUser(context);
    if (!user) return [];
    const chats = await context.db
      .query('chats')
      .withIndex('by_owner_updated', (indexRange) => indexRange.eq('ownerId', String(user._id)))
      .order('desc')
      .take(CHAT_LIST_LIMIT);
    return chats.map(toChatSummary);
  }
});

export const get = query({
  args: { chatId: v.string() },
  handler: async (context, { chatId }): Promise<ChatWithMessages | null> => {
    const user = await currentUser(context);
    if (!user) return null;
    const chat = await loadChatForOwner(context, String(user._id), chatId);
    if (!chat) return null;
    return { chat: toChatSummary(chat), messages: await listRecentMessages(context, chat._id, SHOWN_MESSAGE_LIMIT) };
  }
});

export const beginTurn = internalMutation({
  args: { ownerId: v.string(), chatId: v.optional(v.string()), text: v.string() },
  handler: async (context, { ownerId, chatId, text }): Promise<ChatTurn | null> => {
    const openChatId = await openChatForTurn(context, ownerId, chatId, text);
    if (!openChatId) return null;
    await saveMessage(context, openChatId, { role: 'user', parts: [{ type: 'text', text }] });
    return { chatId: openChatId, messages: await listRecentMessages(context, openChatId, MODEL_HISTORY_LIMIT) };
  }
});

export const saveReply = internalMutation({
  args: { ownerId: v.string(), chatId: v.id('chats'), parts: v.array(v.any()) },
  handler: async (context, { ownerId, chatId, parts }): Promise<void> => {
    const chat = await loadChatForOwner(context, ownerId, chatId);
    if (!chat || parts.length === 0) return;
    await saveMessage(context, chat._id, { role: 'assistant', parts });
  }
});
