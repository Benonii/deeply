import { useMemo, useRef, useState } from 'react';
import { useAuiEvent, useAuiState } from '@assistant-ui/react';

import { CHAT_IMAGE_LIMIT } from '../../convex/lib/chatImages';
import { isImageAttachment } from './chatQuotes';
import { IMAGE_KIND_MESSAGE, IMAGE_LIMIT_MESSAGE, readAttachmentImage, UPLOAD_FAILED_MESSAGE } from './chatImages';

import type { PointerEvent } from 'react';
import type { Attachment } from '@assistant-ui/react';
import type { ChatImageView, ComposerImageNote } from '../types';

const SWIPE_DISTANCE = 48;

const NO_ATTACHMENTS: readonly Attachment[] = [];

function isFailed(attachment: Attachment): boolean {
  return attachment.status.type === 'incomplete';
}

export function useHasFailedImage(): boolean {
  return useAuiState((state) => state.composer.attachments.some(isFailed));
}

function readFailureMessage(attachments: readonly Attachment[]): string | null {
  const failed = attachments.find(isFailed);
  if (failed?.status.type !== 'incomplete') return null;
  return failed.status.message ?? UPLOAD_FAILED_MESSAGE;
}

export function useIsImageLimitReached(): boolean {
  return useAuiState((state) => state.composer.attachments.filter(isImageAttachment).length >= CHAT_IMAGE_LIMIT);
}

export function useComposerImageNote(): ComposerImageNote | null {
  const failureMessage = useAuiState((state) => readFailureMessage(state.composer.attachments));
  const isLimitReached = useIsImageLimitReached();
  const [addError, setAddError] = useState<string | null>(null);
  useAuiEvent('composer.attachmentAddError', (event) => {
    if (event.attachmentId) return;
    setAddError(event.reason === 'not-accepted' ? IMAGE_KIND_MESSAGE : event.message);
  });
  useAuiEvent('composer.attachmentAdd', () => setAddError(null));
  useAuiEvent('composer.send', () => setAddError(null));
  if (failureMessage) return { kind: 'error', message: failureMessage };
  if (addError) return { kind: 'error', message: addError };
  if (isLimitReached) return { kind: 'limit', message: IMAGE_LIMIT_MESSAGE };
  return null;
}

export function useMessageImages(): { attachmentIDs: string[]; images: ChatImageView[] } {
  const attachments = useAuiState(
    (state) => state.message.submission?.attachments ?? state.message.attachments ?? NO_ATTACHMENTS
  );
  return useMemo(() => {
    const shown = attachments.flatMap((attachment) => {
      const image = readAttachmentImage(attachment);
      return image ? [{ attachmentID: attachment.id, image }] : [];
    });
    return { attachmentIDs: shown.map((entry) => entry.attachmentID), images: shown.map((entry) => entry.image) };
  }, [attachments]);
}

export function useHasMessageBubble(): boolean {
  return useAuiState((state) => {
    const hasText = state.message.parts.some((part) => part.type === 'text' && part.text.trim() !== '');
    return hasText || state.message.parts.some((part) => part.type === 'data' && part.name === 'quote');
  });
}

export function useSwipe(onSwipe: (direction: number) => void) {
  const startReference = useRef<{ x: number; y: number } | null>(null);
  const hasSwipedReference = useRef(false);
  const onPointerDown = (event: PointerEvent) => {
    startReference.current = { x: event.clientX, y: event.clientY };
    hasSwipedReference.current = false;
  };
  const onPointerUp = (event: PointerEvent) => {
    const start = startReference.current;
    startReference.current = null;
    if (!start) return;
    const distanceX = event.clientX - start.x;
    if (Math.abs(distanceX) < SWIPE_DISTANCE || Math.abs(distanceX) < Math.abs(event.clientY - start.y)) return;
    hasSwipedReference.current = true;
    onSwipe(distanceX < 0 ? 1 : -1);
  };
  return { onPointerDown, onPointerUp, hasSwipedReference };
}
