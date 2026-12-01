import { CHAT_IMAGE_LIMIT, CHAT_IMAGE_MAX_EDGE } from '../../convex/lib/chatImages';
import { chatImageMetadataSchema } from '../lib/validators';

import type { Attachment, ThreadUserMessagePart } from '@assistant-ui/react';
import type { ChatImageView, ImageSize } from '../types';

export const CHAT_IMAGE_ACCEPT = 'image/*,.heic,.heif';

export const CHAT_CAMERA_ACCEPT = 'image/*';

export const CHAT_CAMERA_CAPTURE = 'environment';

export const ORIGINAL_IMAGE_MAX_BYTES = 20 * 1024 * 1024;

export const CHAT_IMAGE_MAX_PIXELS = 1_150_000;

export const JPEG_QUALITY = 0.85;

export const IMAGE_LIMIT_MESSAGE = `Up to ${CHAT_IMAGE_LIMIT} images per message.`;

export const IMAGE_KIND_MESSAGE = `Images only, up to ${CHAT_IMAGE_LIMIT} per message.`;

export const ORIGINAL_SIZE_MESSAGE = `Images must be ${ORIGINAL_IMAGE_MAX_BYTES / 1024 / 1024} MB or smaller.`;

export const UNREADABLE_IMAGE_MESSAGE = 'That image could not be opened. Try a JPEG or PNG.';

export const UPLOAD_FAILED_MESSAGE = 'One image failed to upload. Tap it to retry.';

export function readShrunkSize(size: ImageSize): ImageSize {
  const scale = Math.min(
    1,
    CHAT_IMAGE_MAX_EDGE / Math.max(size.width, size.height),
    Math.sqrt(CHAT_IMAGE_MAX_PIXELS / (size.width * size.height))
  );
  return scaleSize(size, scale);
}

export function scaleSize(size: ImageSize, scale: number): ImageSize {
  return { width: Math.max(1, Math.round(size.width * scale)), height: Math.max(1, Math.round(size.height * scale)) };
}

export function renameForMediaType(filename: string, mediaType: string): string {
  const extension = mediaType === 'image/png' ? 'png' : 'jpg';
  const stem = filename.replace(/\.[^.]+$/, '');
  return `${stem || 'image'}.${extension}`;
}

function findImagePart(content: readonly ThreadUserMessagePart[] | undefined) {
  return content?.find((part) => part.type === 'image');
}

export function readImageMetadata(attachment: Attachment) {
  const parsed = chatImageMetadataSchema.safeParse(findImagePart(attachment.content)?.providerMetadata);
  return parsed.success ? parsed.data.deeply : null;
}

export function readPreviewURL(attachment: Attachment): string | null {
  return findImagePart(attachment.content)?.image ?? null;
}

export function readAttachmentImage(attachment: Attachment): ChatImageView | null {
  const url = readPreviewURL(attachment);
  if (!url) return null;
  const metadata = readImageMetadata(attachment);
  const caption = metadata?.caption ?? null;
  const size = metadata ? { width: metadata.width, height: metadata.height } : null;
  return { url, alt: caption ?? attachment.name, caption, size };
}

export function readWrappedIndex(index: number, count: number): number {
  return (index + count) % count;
}
