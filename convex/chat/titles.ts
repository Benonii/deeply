import { v } from 'convex/values';

import { internal } from '../_generated/api';
import { internalAction, internalMutation, internalQuery } from '../_generated/server';
import { listHistoryImages, readCaptions } from '../chatImageRows';
import { hasOpeningTitle } from '../chatTitleRows';
import { renderStoredMessage } from '../lib/chatHistory';
import { fitText, wrapInTag } from '../lib/textBudget';
import { readWrittenTitle } from '../lib/titles';
import { recordModelUsage } from './meter';
import { generateChatText } from './model';
import { TITLE_SYSTEM } from './titlePrompt';

import type { ChatOpening } from './types';

const OPENING_ROW_LIMIT = 6;

const MESSAGE_CHARACTERS = 1500;

const TITLE_OUTPUT_TOKENS = 500;

export const readOpening = internalQuery({
  args: { chatId: v.id('chats') },
  handler: async (context, { chatId }): Promise<ChatOpening | null> => {
    const chat = await context.db.get(chatId);
    if (!chat || !(await hasOpeningTitle(context, chat))) return null;
    const rows = await context.db
      .query('chatMessages')
      .withIndex('by_chat', (indexRange) => indexRange.eq('chatId', chatId))
      .take(OPENING_ROW_LIMIT);
    const storedRows = rows.map((row) => ({ ...row, id: row._id }));
    const captions = readCaptions(await listHistoryImages(context, storedRows));
    const text = storedRows
      .map((row) => wrapInTag(row.role, fitText(renderStoredMessage(row, captions), MESSAGE_CHARACTERS).text))
      .join('\n');
    return { ownerId: chat.ownerId, text };
  }
});

export const save = internalMutation({
  args: { chatId: v.id('chats'), title: v.string() },
  handler: async (context, { chatId, title }): Promise<void> => {
    const chat = await context.db.get(chatId);
    if (chat && (await hasOpeningTitle(context, chat))) await context.db.patch(chatId, { title });
  }
});

export const write = internalAction({
  args: { chatId: v.id('chats') },
  handler: async (actionContext, { chatId }): Promise<void> => {
    const opening = await actionContext.runQuery(internal.chat.titles.readOpening, { chatId });
    if (!opening) return;
    try {
      const { text: written, usage } = await generateChatText({
        instructions: TITLE_SYSTEM,
        messages: [{ role: 'user', content: wrapInTag('chat-opening', opening.text) }],
        maxOutputTokens: TITLE_OUTPUT_TOKENS
      });
      const reference = `chatTitle:${chatId}`;
      await recordModelUsage(actionContext, { userId: opening.ownerId, kind: 'chatTitle', reference, usage });
      const title = readWrittenTitle(written);
      if (title) await actionContext.runMutation(internal.chat.titles.save, { chatId, title });
    } catch (error) {
      console.error('chat title failed', error instanceof Error ? error.message : String(error));
    }
  }
});
