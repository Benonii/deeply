import { ConvexError, v } from 'convex/values';

import { mutation } from './_generated/server';
import { currentUser } from './auth';
import { isAcceptedProfilePhoto, PROFILE_PHOTO_REJECTED_MESSAGE } from './lib/profilePhotos';
import { rateLimiter } from './rateLimits';

import type { ProfilePhotoSaveResult } from './lib/types';

const SIGNED_OUT_MESSAGE = 'Sign in again, then change your photo.';
const UPLOAD_LIMIT_MESSAGE = 'That is a lot of photos at once. Try again later.';

export const generateUploadUrl = mutation({
  args: {},
  handler: async (context): Promise<string> => {
    const user = await currentUser(context);
    if (!user) throw new ConvexError(SIGNED_OUT_MESSAGE);
    const limit = await rateLimiter.limit(context, 'profilePhotoUpload', { key: user._id });
    if (!limit.ok) throw new ConvexError(UPLOAD_LIMIT_MESSAGE);
    return context.storage.generateUploadUrl();
  }
});

export const save = mutation({
  args: { storageId: v.id('_storage') },
  handler: async (context, { storageId }): Promise<ProfilePhotoSaveResult> => {
    const user = await currentUser(context);
    if (!user) return { kind: 'rejected', message: SIGNED_OUT_MESSAGE };
    const file = await context.db.system.get(storageId);
    const url =
      file && isAcceptedProfilePhoto(file.contentType, file.size) && (await context.storage.getUrl(storageId));
    if (!url) {
      if (file) await context.storage.delete(storageId);
      return { kind: 'rejected', message: PROFILE_PHOTO_REJECTED_MESSAGE };
    }
    const previousPhoto = await context.db
      .query('profilePhotos')
      .withIndex('by_user', (indexRange) => indexRange.eq('userId', user._id))
      .unique();
    if (previousPhoto) {
      await context.storage.delete(previousPhoto.storageId);
      await context.db.delete(previousPhoto._id);
    }
    await context.db.insert('profilePhotos', { userId: user._id, storageId });
    return { kind: 'saved', url };
  }
});
