import { v } from 'convex/values';

import { internal } from '../_generated/api';
import { internalAction, internalMutation, internalQuery } from '../_generated/server';
import { toTurnImage } from '../chatImageRows';
import { shorten } from '../checks/moduleText';
import { toImageFilePart } from '../lib/chatImages';
import { readImageContents } from './images';
import { generateChatText } from './model';
import { CAPTION_REQUEST, CAPTION_SYSTEM } from './prompt';

import type { Id } from '../_generated/dataModel';
import type { ActionCtx } from '../_generated/server';
import type { ChatImageContent, TurnImage } from '../lib/types';

const CAPTION_OUTPUT_TOKENS = 200;

const CAPTION_MAX_LENGTH = 400;

const RETRY_DELAY_MILLISECONDS = 30 * 1000;

const LAST_ATTEMPT = 1;

export const listUncaptioned = internalQuery({
  args: { messageId: v.id('chatMessages') },
  handler: async (context, { messageId }): Promise<TurnImage[]> => {
    const images = await context.db
      .query('chatImages')
      .withIndex('by_message', (indexRange) => indexRange.eq('messageId', messageId))
      .collect();
    return images.filter((image) => !image.caption).map(toTurnImage);
  }
});

export const saveCaption = internalMutation({
  args: { imageId: v.string(), caption: v.string() },
  handler: async (context, { imageId, caption }) => {
    const id = context.db.normalizeId('chatImages', imageId);
    const image = id ? await context.db.get(id) : null;
    if (image && !image.caption) await context.db.patch(image._id, { caption });
  }
});

async function writeCaption(actionContext: ActionCtx, image: ChatImageContent): Promise<boolean> {
  try {
    const caption = await generateChatText({
      instructions: CAPTION_SYSTEM,
      messages: [{ role: 'user', content: [{ type: 'text', text: CAPTION_REQUEST }, toImageFilePart(image)] }],
      maxOutputTokens: CAPTION_OUTPUT_TOKENS
    });
    if (!caption) return false;
    await actionContext.runMutation(internal.chat.captions.saveCaption, {
      imageId: image.imageId,
      caption: shorten(caption, CAPTION_MAX_LENGTH)
    });
    return true;
  } catch (error) {
    console.error('chat image caption failed', error instanceof Error ? error.message : String(error));
    return false;
  }
}

export async function writeCaptions(actionContext: ActionCtx, messageId: Id<'chatMessages'>, attempt: number) {
  const images = await actionContext.runQuery(internal.chat.captions.listUncaptioned, { messageId });
  const contents = await readImageContents(actionContext, images);
  const written = await Promise.all(contents.map((image) => writeCaption(actionContext, image)));
  if (!written.includes(false) || attempt >= LAST_ATTEMPT) return;
  await actionContext.scheduler.runAfter(RETRY_DELAY_MILLISECONDS, internal.chat.captions.write, {
    messageId,
    attempt: attempt + 1
  });
}

export const write = internalAction({
  args: { messageId: v.id('chatMessages'), attempt: v.number() },
  handler: async (actionContext, { messageId, attempt }) => writeCaptions(actionContext, messageId, attempt)
});
