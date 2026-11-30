import { buildShownImagePart, buildStoredImagePart, isPendingImageOf } from './lib/chatImages';
import { isStoredImagePart } from './lib/chatImages';

import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import type { StoredChatMessage, StoredImagePart } from './lib/types';

export async function loadPendingImage(context: QueryCtx, ownerId: string, imageId: string) {
  const id = context.db.normalizeId('chatImages', imageId);
  const image = id ? await context.db.get(id) : null;
  return image && isPendingImageOf(image, ownerId) ? image : null;
}

export async function deleteImage(context: MutationCtx, image: Doc<'chatImages'>): Promise<void> {
  await context.db.delete(image._id);
  await context.storage.delete(image.storageId);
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

async function showImagePart(context: QueryCtx, messageId: string, part: StoredImagePart) {
  const id = context.db.normalizeId('chatImages', part.imageId);
  const image = id ? await context.db.get(id) : null;
  if (image?.messageId !== messageId) return null;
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
