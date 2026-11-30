import { CHAT_IMAGE_MAX_BYTES } from '../../convex/lib/chatImages';
import { JPEG_QUALITY, readShrunkSize, scaleSize, UNREADABLE_IMAGE_MESSAGE } from './chatImages';

import type { ChatImageMediaType } from '../../convex/lib/types';
import type { ImageSize, ShrunkImage } from '../types';

const OPAQUE_FILE_TYPES = new Set(['image/jpeg', 'image/heic', 'image/heif']);

const OVERSIZED_STEP = 0.75;

async function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return image;
  } catch {
    throw new Error(UNREADABLE_IMAGE_MESSAGE);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawImage(image: HTMLImageElement, size: ImageSize): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error(UNREADABLE_IMAGE_MESSAGE);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, size.width, size.height);
  return context;
}

function hasTransparency(context: CanvasRenderingContext2D): boolean {
  const { data } = context.getImageData(0, 0, context.canvas.width, context.canvas.height);
  for (let alphaIndex = 3; alphaIndex < data.length; alphaIndex += 4) {
    if (data[alphaIndex] < 255) return true;
  }
  return false;
}

function encodeCanvas(canvas: HTMLCanvasElement, mediaType: ChatImageMediaType): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error(UNREADABLE_IMAGE_MESSAGE))),
      mediaType,
      JPEG_QUALITY
    );
  });
}

export async function shrinkImage(file: File): Promise<ShrunkImage> {
  const image = await loadImage(file);
  const canBeTransparent = !OPAQUE_FILE_TYPES.has(file.type);
  let size = readShrunkSize({ width: image.naturalWidth, height: image.naturalHeight });
  for (;;) {
    const context = drawImage(image, size);
    const mediaType = canBeTransparent && hasTransparency(context) ? 'image/png' : 'image/jpeg';
    const blob = await encodeCanvas(context.canvas, mediaType);
    if (blob.size <= CHAT_IMAGE_MAX_BYTES) return { blob, mediaType, ...size };
    size = scaleSize(size, OVERSIZED_STEP);
  }
}
