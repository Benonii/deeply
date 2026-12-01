import { buildShownImagePart, buildStoredImagePart, isPendingImageOf } from './lib/chatImages';
import { isStoredImagePart, listStoredImageParts } from './lib/chatImages';

import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import type { StoredChatMessage, StoredChatRow, StoredImagePart, TurnImage } from './lib/types';

async function loadImage(context: QueryCtx, imageId: string): Promise<Doc<'chatImages'> | null> {
  const id = context.db.normalizeId('chatImages', imageId);
  return id ? await context.db.get(id) : null;
}

export async function loadPendingImage(context: QueryCtx, ownerId: string, imageId: string) {
  const image = await loadImage(context, imageId);
  return image && isPendingImageOf(image, ownerId) ? image : null;
}

export async function deleteImage(context: MutationCtx, image: Doc<'chatImages'>): Promise<void> {
  await context.db.delete(image._id);
  await context.storage.delete(image.storageId);
}

export async function releaseMessageImages(
  context: MutationCtx,
  messageId: Id<'chatMessages'>,
  keptImageIds: ReadonlySet<string>
): Promise<void> {
  const images = await context.db
    .query('chatImages')
    .withIndex('by_message', (indexRange) => indexRange.eq('messageId', messageId))
    .collect();
  for (const image of images) {
    if (keptImageIds.has(image._id)) await context.db.patch(image._id, { chatId: undefined, messageId: undefined });
    else await deleteImage(context, image);
  }
}

export async function claimImages(
  context: MutationCtx,
  ownerId: string,
  imageIds: string[]
): Promise<Doc<'chatImages'>[] | null> {
  const images = await Promise.all(imageIds.map((imageId) => loadPendingImage(context, ownerId, imageId)));
  return images.every((image) => image !== null) ? images : null;
}

export function buildClaimedImageParts(images: Doc<'chatImages'>[]): StoredImagePart[] {
  return images.map((image) => buildStoredImagePart({ ...image, imageId: image._id }));
}

export async function attachImages(
  context: MutationCtx,
  images: Doc<'chatImages'>[],
  message: { chatId: Id<'chats'>; messageId: Id<'chatMessages'> }
): Promise<void> {
  await Promise.all(images.map((image) => context.db.patch(image._id, message)));
}

async function loadMessageImage(context: QueryCtx, messageId: string, part: StoredImagePart) {
  const image = await loadImage(context, part.imageId);
  return image?.messageId === messageId ? image : null;
}

export function toTurnImage(image: Doc<'chatImages'>): TurnImage {
  const { storageId, mediaType, caption } = image;
  return { imageId: image._id, storageId, mediaType, ...(caption ? { caption } : {}) };
}

export async function listHistoryImages(context: QueryCtx, rows: StoredChatRow[]): Promise<TurnImage[]> {
  const images = await Promise.all(
    rows.flatMap((row) => listStoredImageParts(row.parts).map((part) => loadMessageImage(context, row.id, part)))
  );
  return images.filter((image) => image !== null).map(toTurnImage);
}

function isSentImageOf(image: Doc<'chatImages'> | null, ownerId: string): image is Doc<'chatImages'> {
  return image?.ownerId === ownerId && image.messageId !== undefined;
}

export async function listOwnedSentImages(context: QueryCtx, ownerId: string, imageIds: string[]) {
  const images = await Promise.all(imageIds.map((imageId) => loadImage(context, imageId)));
  return images.filter((image) => isSentImageOf(image, ownerId)).map(toTurnImage);
}

export function readCaptions(images: TurnImage[]): Map<string, string> {
  return new Map(images.flatMap((image) => (image.caption ? [[image.imageId, image.caption] as const] : [])));
}

async function showImagePart(context: QueryCtx, messageId: string, part: StoredImagePart) {
  const image = await loadMessageImage(context, messageId, part);
  if (!image) return null;
  const url = await context.storage.getUrl(image.storageId);
  return url ? buildShownImagePart({ ...image, imageId: image._id, url }) : null;
}

export async function showImages(context: QueryCtx, row: StoredChatMessage): Promise<StoredChatMessage> {
  if (!row.parts.some(isStoredImagePart)) return row;
  const parts = await Promise.all(
    row.parts.map((part) => (isStoredImagePart(part) ? showImagePart(context, row._id, part) : part))
  );
  return { ...row, parts: parts.filter((part) => part !== null) };
}
