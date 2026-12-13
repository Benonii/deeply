export const PROFILE_PHOTO_MAX_BYTES = 1024 * 1024;

export const PROFILE_PHOTO_SIDE = 512;

export const PROFILE_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const PROFILE_PHOTO_REJECTED_MESSAGE = 'That photo could not be saved. Try a PNG, JPEG or WebP image.';

export function isAcceptedProfilePhoto(contentType: string | undefined, byteSize: number): boolean {
  return contentType !== undefined && PROFILE_PHOTO_TYPES.includes(contentType) && byteSize <= PROFILE_PHOTO_MAX_BYTES;
}
