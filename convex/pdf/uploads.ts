import { ConvexError, v } from 'convex/values';

import { internal } from '../_generated/api';
import { internalMutation, mutation } from '../_generated/server';
import { readOwnerId } from '../chats';
import { readAbandonedCutoff } from '../lib/chatImages';
import { rateLimiter } from '../rateLimits';

import type { Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';

const ABANDONED_UPLOAD_BATCH = 200;

const SIGNED_OUT_MESSAGE = 'Sign in to build a course from a PDF.';

const UPLOAD_LIMIT_MESSAGE = 'That is a lot of PDFs at once. Try again in a few minutes.';

export const generateUploadUrl = mutation({
  args: {},
  handler: async (context): Promise<string> => {
    const ownerId = await readOwnerId(context);
    if (!ownerId) throw new ConvexError(SIGNED_OUT_MESSAGE);
    const limit = await rateLimiter.limit(context, 'pdfUpload', { key: ownerId });
    if (!limit.ok) throw new ConvexError(UPLOAD_LIMIT_MESSAGE);
    return context.storage.generateUploadUrl();
  }
});

function findUpload(context: MutationCtx, storageId: Id<'_storage'>) {
  return context.db
    .query('pdfUploads')
    .withIndex('by_storage', (indexRange) => indexRange.eq('storageId', storageId))
    .unique();
}

export const register = mutation({
  args: { storageId: v.id('_storage') },
  handler: async (context, { storageId }): Promise<void> => {
    const ownerId = await readOwnerId(context);
    if (!ownerId) throw new ConvexError(SIGNED_OUT_MESSAGE);
    if ((await context.db.system.get(storageId)) === null || (await findUpload(context, storageId))) return;
    await context.db.insert('pdfUploads', { ownerId, storageId, createdAt: Date.now() });
  }
});

export async function readUploadSize(
  context: MutationCtx,
  ownerId: string,
  storageId: Id<'_storage'>,
  mediaType: string
): Promise<number | null> {
  const upload = await findUpload(context, storageId);
  const file = upload?.ownerId === ownerId ? await context.db.system.get(storageId) : null;
  return file?.contentType === mediaType ? file.size : null;
}

export async function claimUploads(context: MutationCtx, storageIDs: Id<'_storage'>[]): Promise<void> {
  for (const storageId of storageIDs) {
    const upload = await findUpload(context, storageId);
    if (upload) await context.db.delete(upload._id);
  }
}

export const deleteAbandoned = internalMutation({
  args: {},
  handler: async (context): Promise<number> => {
    const uploads = await context.db
      .query('pdfUploads')
      .withIndex('by_created', (indexRange) => indexRange.lt('createdAt', readAbandonedCutoff(Date.now())))
      .take(ABANDONED_UPLOAD_BATCH);
    for (const upload of uploads) {
      await context.db.delete(upload._id);
      await context.storage.delete(upload.storageId);
    }
    if (uploads.length === ABANDONED_UPLOAD_BATCH)
      await context.scheduler.runAfter(0, internal.pdf.uploads.deleteAbandoned, {});
    return uploads.length;
  }
});
