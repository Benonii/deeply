import { v } from 'convex/values';

import { internal } from '../_generated/api';
import { internalAction, internalMutation, internalQuery } from '../_generated/server';
import { listHistoryImages, readCaptions } from '../chatImageRows';
import { renderStoredMessage } from '../lib/chatHistory';
import { fitText } from '../lib/textBudget';
import { CONTEXT_BUDGETS } from './context';
import { recordModelUsage } from './meter';
import { generateChatText } from './model';
import { buildSummaryPrompt, SUMMARY_SYSTEM } from './prompt';

import type { OlderTurns } from './types';

const OLDER_ROW_LIMIT = 200;

const OLDER_TURNS_CHARACTERS = 60000;

const SUMMARY_OUTPUT_TOKENS = 500;

export const readOlderTurns = internalQuery({
  args: { chatId: v.id('chats'), until: v.number() },
  handler: async (context, { chatId, until }): Promise<OlderTurns | null> => {
    const chat = await context.db.get(chatId);
    if (!chat) return null;
    const coveredUntil = chat.memory?.coveredUntil ?? 0;
    if (until <= coveredUntil) return null;
    const rows = await context.db
      .query('chatMessages')
      .withIndex('by_chat', (indexRange) =>
        indexRange.eq('chatId', chatId).gt('createdAt', coveredUntil).lt('createdAt', until)
      )
      .take(OLDER_ROW_LIMIT);
    const storedRows = rows.map((row) => ({ ...row, id: row._id }));
    const captions = readCaptions(await listHistoryImages(context, storedRows));
    const lines = storedRows.flatMap((row) => {
      const text = renderStoredMessage(row, captions);
      return text ? [`${row.role === 'user' ? 'Person' : 'Assistant'}: ${text}`] : [];
    });
    return { ownerId: chat.ownerId, previousSummary: chat.memory?.text ?? '', text: lines.join('\n') };
  }
});

export const saveMemory = internalMutation({
  args: { chatId: v.id('chats'), text: v.string(), coveredUntil: v.number() },
  handler: async (context, { chatId, text, coveredUntil }) => {
    const chat = await context.db.get(chatId);
    if (!chat || (chat.memory?.coveredUntil ?? 0) >= coveredUntil) return;
    await context.db.patch(chatId, { memory: { text, coveredUntil } });
  }
});

export const refresh = internalAction({
  args: { chatId: v.id('chats'), until: v.number() },
  handler: async (actionContext, { chatId, until }) => {
    const older = await actionContext.runQuery(internal.chat.memory.readOlderTurns, { chatId, until });
    if (!older?.text) return;
    try {
      const turns = fitText(older.text, OLDER_TURNS_CHARACTERS).text;
      const prompt = buildSummaryPrompt(older.previousSummary, turns);
      const { text: summary, usage } = await generateChatText({
        instructions: SUMMARY_SYSTEM,
        messages: [{ role: 'user', content: prompt }],
        maxOutputTokens: SUMMARY_OUTPUT_TOKENS
      });
      const reference = `chatMemory:${chatId}:${until}`;
      await recordModelUsage(actionContext, { userId: older.ownerId, kind: 'chatMemory', reference, usage });
      if (!summary) return;
      const text = fitText(summary, CONTEXT_BUDGETS.summary).text;
      await actionContext.runMutation(internal.chat.memory.saveMemory, { chatId, text, coveredUntil: until });
    } catch (error) {
      console.error('chat summary failed', error instanceof Error ? error.message : String(error));
    }
  }
});
