import { v } from 'convex/values';

import { internalMutation, query } from './_generated/server';
import { loadChatForOwner, readOwnerId } from './chats';

import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import type { BriefView, SaveBriefOutcome } from './lib/types';

const COURSE_CHAT_PROBLEM =
  'This chat already holds a course, so a brief would not fit here. Answer in the chat, or offer a new chat for the brief.';

const briefSource = v.object({ title: v.string(), url: v.string() });

function toBriefView(brief: Doc<'briefs'>): BriefView {
  return { id: brief._id, title: brief.title, body: brief.body, sources: brief.sources, updatedAt: brief.updatedAt };
}

export async function readChatBrief(context: QueryCtx, chat: Doc<'chats'>): Promise<Doc<'briefs'> | null> {
  const brief = chat.briefId ? await context.db.get(chat.briefId) : null;
  return brief?.ownerId === chat.ownerId ? brief : null;
}

export async function deleteChatBrief(context: MutationCtx, chatId: Id<'chats'>): Promise<void> {
  const briefs = await context.db
    .query('briefs')
    .withIndex('by_chat', (indexRange) => indexRange.eq('chatId', chatId))
    .collect();
  for (const brief of briefs) await context.db.delete(brief._id);
}

export const save = internalMutation({
  args: { ownerId: v.string(), chatId: v.string(), title: v.string(), body: v.string(), sources: v.array(briefSource) },
  handler: async (context, { ownerId, chatId, title, body, sources }): Promise<SaveBriefOutcome> => {
    const chat = await loadChatForOwner(context, ownerId, chatId);
    if (!chat) return { kind: 'refused', problem: 'This chat is gone.' };
    if (chat.courseId || chat.requestId) return { kind: 'refused', problem: COURSE_CHAT_PROBLEM };
    const updatedAt = Date.now();
    const existing = await readChatBrief(context, chat);
    if (existing) {
      await context.db.patch(existing._id, { title, body, sources, updatedAt });
      return { kind: 'saved', briefId: existing._id, isRewrite: true };
    }
    const briefId = await context.db.insert('briefs', { ownerId, chatId: chat._id, title, body, sources, updatedAt });
    await context.db.patch(chat._id, { briefId, updatedAt });
    return { kind: 'saved', briefId, isRewrite: false };
  }
});

export const read = query({
  args: { briefId: v.string() },
  handler: async (context, { briefId }): Promise<BriefView | null> => {
    const ownerId = await readOwnerId(context);
    const id = context.db.normalizeId('briefs', briefId);
    const brief = ownerId && id ? await context.db.get(id) : null;
    return brief && brief.ownerId === ownerId ? toBriefView(brief) : null;
  }
});
