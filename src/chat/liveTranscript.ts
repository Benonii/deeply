import type { LiveTranscriptSegment, LiveTranscriptParts, RealtimeServerEvent } from '../types';

function upsertSegment(
  segments: LiveTranscriptSegment[],
  id: string,
  change: (segment: LiveTranscriptSegment) => LiveTranscriptSegment
) {
  const existing = segments.find((segment) => segment.id === id);
  if (!existing) return [...segments, change({ id, text: '', isFinal: false, hasFailed: false })];
  return segments.map((segment) => (segment.id === id ? change(segment) : segment));
}

export function applyRealtimeEvent(
  segments: LiveTranscriptSegment[],
  event: RealtimeServerEvent
): LiveTranscriptSegment[] {
  switch (event.type) {
    case 'conversation.item.input_audio_transcription.delta':
      return upsertSegment(segments, event.item_id, (segment) =>
        segment.isFinal ? segment : { ...segment, text: `${segment.text}${event.delta ?? ''}` }
      );
    case 'conversation.item.input_audio_transcription.completed':
      return upsertSegment(segments, event.item_id, (segment) => ({
        ...segment,
        text: event.transcript,
        isFinal: true
      }));
    case 'conversation.item.input_audio_transcription.failed':
      return upsertSegment(segments, event.item_id, (segment) => ({ ...segment, isFinal: true, hasFailed: true }));
    case 'input_audio_buffer.committed':
      return upsertSegment(segments, event.item_id, (segment) => segment);
    default:
      return segments;
  }
}

function joinTexts(segments: LiveTranscriptSegment[]): string {
  return segments
    .map((segment) => segment.text.trim())
    .filter((text) => text.length > 0)
    .join(' ');
}

export function readTranscriptParts(segments: LiveTranscriptSegment[]): LiveTranscriptParts {
  const firstPendingIndex = segments.findIndex((segment) => !segment.isFinal);
  const text = joinTexts(segments);
  if (firstPendingIndex === -1) return { text, pendingLength: 0 };
  const finalText = joinTexts(segments.slice(0, firstPendingIndex));
  const separatorLength = finalText.length > 0 && text.length > finalText.length ? 1 : 0;
  return { text, pendingLength: text.length - finalText.length - separatorLength };
}

export function hasPendingSegments(segments: LiveTranscriptSegment[]): boolean {
  return segments.some((segment) => !segment.isFinal);
}

export function hasFailedSegments(segments: LiveTranscriptSegment[]): boolean {
  return segments.some((segment) => segment.hasFailed);
}

export function dropPendingSegments(segments: LiveTranscriptSegment[]): LiveTranscriptSegment[] {
  return segments.filter((segment) => segment.isFinal);
}

export function readFinishedParts(parts: LiveTranscriptParts): LiveTranscriptParts {
  return { text: parts.text.slice(0, parts.text.length - parts.pendingLength).trim(), pendingLength: 0 };
}
