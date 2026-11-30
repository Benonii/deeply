import { chatImageFilePart } from '../chat/validators';

import type { FilePart } from 'ai';

import type { ChatImageClaim, ChatImageContent, ChatImageMediaType } from './types';
import type { ChatImageUpload } from './types';
import type { ImageIdReading, ShownImage, ShownImagePart } from './types';
import type { StoredImagePart, UploadCheck } from './types';

export const CHAT_IMAGE_LIMIT = 4;

export const CHAT_IMAGE_MAX_BYTES = 2 * 1024 * 1024;

export const CHAT_IMAGE_MAX_EDGE = 1568;

export const ABANDONED_IMAGE_AGE_MILLISECONDS = 24 * 60 * 60 * 1000;

const FILENAME_MAX_LENGTH = 120;

const FALLBACK_FILENAME = 'image';

const CHAT_IMAGE_MEDIA_TYPES: ChatImageMediaType[] = ['image/jpeg', 'image/png'];

export const EMPTY_MESSAGE_MESSAGE = 'Write a message or attach an image.';

export const TOO_MANY_IMAGES_MESSAGE = `Attach up to ${CHAT_IMAGE_LIMIT} images per message.`;

export const UNREADABLE_IMAGE_MESSAGE = 'An attached image could not be read. Remove it and attach it again.';

export const DUPLICATE_IMAGE_MESSAGE = 'Each attached image can be sent once. Remove the copy and try again.';

export const UNAVAILABLE_IMAGE_MESSAGE = 'An attached image is no longer available. Remove it and attach it again.';

export const IMAGE_TYPE_MESSAGE = 'Images must be JPEG or PNG.';

export const IMAGE_SIZE_MESSAGE = `Images must be ${CHAT_IMAGE_MAX_BYTES / 1024 / 1024} MB or smaller.`;

export const IMAGE_DIMENSIONS_MESSAGE = `Images must be at most ${CHAT_IMAGE_MAX_EDGE} pixels on each side.`;

function isFilePart(part: unknown): boolean {
  return typeof part === 'object' && part !== null && (part as { type?: unknown }).type === 'file';
}

export function readImageIds(parts: unknown[]): ImageIdReading {
  const fileParts = parts.filter(isFilePart);
  if (fileParts.length > CHAT_IMAGE_LIMIT) return { kind: 'rejected', message: TOO_MANY_IMAGES_MESSAGE };
  const imageIds: string[] = [];
  for (const part of fileParts) {
    const parsed = chatImageFilePart.safeParse(part);
    if (!parsed.success) return { kind: 'rejected', message: UNREADABLE_IMAGE_MESSAGE };
    imageIds.push(parsed.data.providerMetadata.deeply.imageId);
  }
  if (new Set(imageIds).size < imageIds.length) return { kind: 'rejected', message: DUPLICATE_IMAGE_MESSAGE };
  return { kind: 'read', imageIds };
}

export function isChatImageMediaType(mediaType: string | undefined): mediaType is ChatImageMediaType {
  return CHAT_IMAGE_MEDIA_TYPES.some((allowed) => allowed === mediaType);
}

function isAllowedEdge(edge: number): boolean {
  return Number.isInteger(edge) && edge > 0 && edge <= CHAT_IMAGE_MAX_EDGE;
}

export function checkUpload(upload: ChatImageUpload): UploadCheck {
  const { contentType } = upload;
  if (!isChatImageMediaType(contentType)) return { kind: 'rejected', message: IMAGE_TYPE_MESSAGE };
  if (upload.byteSize > CHAT_IMAGE_MAX_BYTES) return { kind: 'rejected', message: IMAGE_SIZE_MESSAGE };
  if (!isAllowedEdge(upload.width) || !isAllowedEdge(upload.height)) {
    return { kind: 'rejected', message: IMAGE_DIMENSIONS_MESSAGE };
  }
  return { kind: 'accepted', mediaType: contentType };
}

export function readImageFilename(filename: string): string {
  const flat = filename.replace(/\s+/g, ' ').trim();
  return flat ? flat.slice(0, FILENAME_MAX_LENGTH) : FALLBACK_FILENAME;
}

export function isPendingImageOf(image: ChatImageClaim | null, ownerId: string): boolean {
  return image?.ownerId === ownerId && image.chatId === undefined && image.messageId === undefined;
}

export function readAbandonedCutoff(now: number): number {
  return now - ABANDONED_IMAGE_AGE_MILLISECONDS;
}

export function isStoredImagePart(part: unknown): part is StoredImagePart {
  if (!isFilePart(part)) return false;
  return typeof (part as { imageId?: unknown }).imageId === 'string';
}

export function buildStoredImagePart(image: Omit<StoredImagePart, 'type'>): StoredImagePart {
  return { type: 'file', mediaType: image.mediaType, filename: image.filename, imageId: image.imageId };
}

export function buildShownImagePart(image: ShownImage): ShownImagePart {
  const { imageId, width, height, caption } = image;
  const providerMetadata = { deeply: { imageId, width, height, ...(caption ? { caption } : {}) } };
  return { type: 'file', url: image.url, mediaType: image.mediaType, filename: image.filename, providerMetadata };
}

export function describeImagePart(part: StoredImagePart, caption?: string): string {
  return `[Image the learner shared: ${caption ?? part.filename}]`;
}

export function listStoredImageParts(parts: unknown[]): StoredImagePart[] {
  return parts.filter(isStoredImagePart);
}

export function toImageFilePart(content: ChatImageContent): FilePart {
  return { type: 'file', data: content.bytes, mediaType: content.mediaType };
}
