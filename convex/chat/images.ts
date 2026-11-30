import { v } from 'convex/values';

import { internal } from '../_generated/api';
import { internalQuery } from '../_generated/server';
import { listOwnedSentImages } from '../chatImageRows';
import { toImageFilePart } from '../lib/chatImages';
import { buildChatContext, listRecentImageIds } from './context';

import type { FilePart } from 'ai';
import type { ActionCtx } from '../_generated/server';
import type { ChatImageContent, TurnImage } from '../lib/types';
import type { ChatContext, ChatTurnData } from './types';

export const readSentImages = internalQuery({
  args: { ownerId: v.string(), imageIds: v.array(v.string()) },
  handler: async (context, { ownerId, imageIds }): Promise<TurnImage[]> =>
    listOwnedSentImages(context, ownerId, imageIds)
});

async function readImageContent(actionContext: ActionCtx, image: TurnImage): Promise<ChatImageContent | null> {
  const blob = await actionContext.storage.get(image.storageId);
  if (!blob) return null;
  return { imageId: image.imageId, mediaType: image.mediaType, bytes: new Uint8Array(await blob.arrayBuffer()) };
}

export async function readImageContents(actionContext: ActionCtx, images: TurnImage[]): Promise<ChatImageContent[]> {
  const contents = await Promise.all(images.map((image) => readImageContent(actionContext, image)));
  return contents.filter((content) => content !== null);
}

export async function readSentImageParts(
  actionContext: ActionCtx,
  ownerId: string,
  imageIds: string[]
): Promise<FilePart[]> {
  if (imageIds.length === 0) return [];
  const images = await actionContext.runQuery(internal.chat.images.readSentImages, { ownerId, imageIds });
  return (await readImageContents(actionContext, images)).map(toImageFilePart);
}

export async function loadChatContext(actionContext: ActionCtx, turnData: ChatTurnData): Promise<ChatContext> {
  const recentImageIds = new Set(listRecentImageIds(turnData.history));
  const recentImages = turnData.historyImages.filter((image) => recentImageIds.has(image.imageId));
  const images = await readImageContents(actionContext, recentImages);
  return buildChatContext({ ...turnData, images });
}
