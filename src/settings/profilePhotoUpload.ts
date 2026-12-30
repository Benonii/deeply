import { PROFILE_PHOTO_SIDE, PROFILE_PHOTO_TYPES } from '../../convex/lib/profilePhotos';

const PHOTO_TYPE = 'image/webp';
const PHOTO_QUALITY = 0.9;

export const UNREADABLE_PHOTO_MESSAGE = 'That file is not a photo we can read. Try a PNG, JPEG or WebP image.';

export const PROFILE_PHOTO_ACCEPT = PROFILE_PHOTO_TYPES.join(',');

function readCropSquare(width: number, height: number) {
  const side = Math.min(width, height);
  return { left: (width - side) / 2, top: (height - side) / 2, side };
}

export async function shrinkProfilePhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(UNREADABLE_PHOTO_MESSAGE);
  });
  const crop = readCropSquare(bitmap.width, bitmap.height);
  const outputSide = Math.min(PROFILE_PHOTO_SIDE, crop.side);
  const canvas = document.createElement('canvas');
  canvas.width = outputSide;
  canvas.height = outputSide;
  const context = canvas.getContext('2d');
  if (!context) throw new Error(UNREADABLE_PHOTO_MESSAGE);
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, crop.left, crop.top, crop.side, crop.side, 0, 0, outputSide, outputSide);
  bitmap.close();
  const photo = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, PHOTO_TYPE, PHOTO_QUALITY));
  if (!photo) throw new Error(UNREADABLE_PHOTO_MESSAGE);
  return photo;
}
