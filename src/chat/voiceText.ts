import { VOICE_MAX_SECONDS } from '../../convex/lib/voice';

import type { LiveTextPlacement, LiveTextRange, LiveTranscriptParts } from '../types';
import type { TextSelection, TranscriptInsertion } from '../types';

export const RECORDING_MIME_TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'];

export const VOICE_UNSUPPORTED_MESSAGE = 'Voice input is not supported in this browser.';

export const MICROPHONE_BLOCKED_MESSAGE =
  'Microphone access is blocked. Allow it in your browser settings, then try again.';

export const MICROPHONE_MISSING_MESSAGE = 'No microphone was found. Connect one and try again.';

export const MICROPHONE_BUSY_MESSAGE = 'Another app is using the microphone. Close it and try again.';

export const MICROPHONE_FAILED_MESSAGE = 'The microphone could not start. Try again.';

export const VOICE_NETWORK_MESSAGE = 'Could not reach the server. Check your connection and try again.';

export const VOICE_LIMIT_MESSAGE = `Recording stops at ${VOICE_MAX_SECONDS / 60} minutes. Here is what you said so far.`;

const MICROPHONE_ERROR_MESSAGES: Record<string, string> = {
  NotAllowedError: MICROPHONE_BLOCKED_MESSAGE,
  SecurityError: MICROPHONE_BLOCKED_MESSAGE,
  NotFoundError: MICROPHONE_MISSING_MESSAGE,
  OverconstrainedError: MICROPHONE_MISSING_MESSAGE,
  NotReadableError: MICROPHONE_BUSY_MESSAGE
};

export function pickRecordingMimeType(isTypeSupported: (mimeType: string) => boolean): string | null {
  return RECORDING_MIME_TYPES.find((mimeType) => isTypeSupported(mimeType)) ?? null;
}

export function readMicrophoneErrorMessage(error: unknown): string {
  const name = error instanceof Error ? error.name : '';
  return MICROPHONE_ERROR_MESSAGES[name] ?? MICROPHONE_FAILED_MESSAGE;
}

export function formatElapsed(totalSeconds: number): string {
  const wholeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(wholeSeconds / 60);
  const seconds = wholeSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function needsSpaceAfter(character: string | undefined): boolean {
  return character !== undefined && !/\s/.test(character);
}

function needsSpaceBefore(character: string | undefined): boolean {
  return character !== undefined && /[\p{L}\p{N}]/u.test(character);
}

export function insertTranscript(selection: TextSelection, transcript: string): TranscriptInsertion {
  const before = selection.text.slice(0, selection.start);
  const after = selection.text.slice(selection.end);
  const leading = needsSpaceAfter(before.at(-1)) ? ' ' : '';
  const trailing = needsSpaceBefore(after.at(0)) ? ' ' : '';
  const trimmed = transcript.trim();
  const inserted = `${leading}${trimmed}${trailing}`;
  const transcriptEnd = before.length + leading.length + trimmed.length;
  return { text: `${before}${inserted}${after}`, caret: before.length + inserted.length, transcriptEnd };
}

export function placeLiveText(text: string, range: LiveTextRange, parts: LiveTranscriptParts): LiveTextPlacement {
  const before = text.slice(0, range.start);
  const after = text.slice(range.end);
  const start = before.length;
  if (parts.text.length === 0) {
    const emptyRange = { start, end: start };
    return { text: `${before}${after}`, range: emptyRange, pendingRange: emptyRange };
  }
  const insertion = insertTranscript({ text: `${before}${after}`, start, end: start }, parts.text);
  return {
    text: insertion.text,
    range: { start, end: insertion.caret },
    pendingRange: { start: insertion.transcriptEnd - parts.pendingLength, end: insertion.transcriptEnd }
  };
}

export function relocateLiveRange(text: string, range: LiveTextRange, placedSegment: string): LiveTextRange {
  if (text.slice(range.start, range.end) === placedSegment) return range;
  const foundAt = placedSegment.length > 0 ? text.lastIndexOf(placedSegment) : -1;
  if (foundAt === -1) return { start: text.length, end: text.length };
  return { start: foundAt, end: foundAt + placedSegment.length };
}

export function followCaret(caret: number, previousRange: LiveTextRange, placement: LiveTextPlacement): number {
  const isBeforeWords = caret < previousRange.start || (caret === previousRange.start && previousRange.end > caret);
  if (isBeforeWords) return caret;
  if (caret > previousRange.end) return caret + placement.range.end - previousRange.end;
  return placement.pendingRange.end;
}
