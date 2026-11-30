import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import { internalMutation, mutation } from './_generated/server';
import { readOwnerId } from './chats';
import { deleteImage, loadPendingImage } from './chatImageRows';
import { checkUpload, readAbandonedCutoff, readImageFilename } from './lib/chatImages';
import { UNAVAILABLE_IMAGE_MESSAGE } from './lib/chatImages';
import { CHAT_SIGNED_OUT_MESSAGE } from './lib/chat';
import { rateLimiter } from './rateLimits';

import type { ChatImageRegistration } from './lib/types';

const ABANDONED_IMAGE_BATCH = 200;

const UPLOAD_LIMIT_MESSAGE = 'That is a lot of images at once. Try again in a few minutes.';

export const generateUploadUrl = mutation({
  args: {},
  handler: async (context): Promise<string> => {
    const ownerId = await readOwnerId(context);
    if (!ownerId) throw new ConvexError(CHAT_SIGNED_OUT_MESSAGE);
    const limit = await rateLimiter.limit(context, 'chatImageUpload', { key: ownerId });
    if (!limit.ok) throw new ConvexError(UPLOAD_LIMIT_MESSAGE);
    return context.storage.generateUploadUrl();
  }
});

export const register = mutation({
  args: { storageId: v.id('_storage'), filename: v.string(), width: v.number(), height: v.number() },
  handler: async (context, { storageId, filename, width, height }): Promise<ChatImageRegistration> => {
    const ownerId = await readOwnerId(context);
    if (!ownerId) return { kind: 'rejected', message: CHAT_SIGNED_OUT_MESSAGE };
    const file = await context.db.system.get(storageId);
    const registered = await context.db
      .query('chatImages')
      .withIndex('by_storage', (indexRange) => indexRange.eq('storageId', storageId))
      .first();
    if (!file || registered) return { kind: 'rejected', message: UNAVAILABLE_IMAGE_MESSAGE };
    const upload = checkUpload({ contentType: file.contentType, byteSize: file.size, width, height });
    if (upload.kind === 'rejected') {
      await context.storage.delete(storageId);
      return upload;
    }
    const imageId = await context.db.insert('chatImages', {
      ownerId,
      storageId,
      mediaType: upload.mediaType,
      width,
      height,
      byteSize: file.size,
      filename: readImageFilename(filename),
      createdAt: Date.now()
    });
    return { kind: 'registered', imageId, width, height };
  }
});

export const remove = mutation({
  args: { imageId: v.string() },
  handler: async (context, { imageId }): Promise<boolean> => {
    const ownerId = await readOwnerId(context);
    const image = ownerId ? await loadPendingImage(context, ownerId, imageId) : null;
    if (!image) return false;
    await deleteImage(context, image);
    return true;
  }
});

export const deleteAbandoned = internalMutation({
  args: {},
  handler: async (context): Promise<number> => {
    const images = await context.db
      .query('chatImages')
      .withIndex('by_chat_created', (indexRange) =>
        indexRange.eq('chatId', undefined).lt('createdAt', readAbandonedCutoff(Date.now()))
      )
      .take(ABANDONED_IMAGE_BATCH);
    for (const image of images) await deleteImage(context, image);
    if (images.length === ABANDONED_IMAGE_BATCH) {
      await context.scheduler.runAfter(0, internal.chatImages.deleteAbandoned, {});
    }
    return images.length;
  }
});
