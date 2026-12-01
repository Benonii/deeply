import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { applyRealtimeEvent, dropPendingSegments, readTranscriptParts } from './liveTranscript';

import type { LiveTranscriptSegment, RealtimeServerEvent } from '../types';

const delta = (itemID: string, text: string): RealtimeServerEvent => ({
  type: 'conversation.item.input_audio_transcription.delta',
  item_id: itemID,
  delta: text
});

const completed = (itemID: string, transcript: string): RealtimeServerEvent => ({
  type: 'conversation.item.input_audio_transcription.completed',
  item_id: itemID,
  transcript
});

const replay = (events: RealtimeServerEvent[]) =>
  events.reduce<LiveTranscriptSegment[]>((segments, event) => applyRealtimeEvent(segments, event), []);

describe('live transcript', () => {
  it('builds words up from deltas and keeps them pending until the segment completes', () => {
    const segments = replay([delta('a', ' Explain'), delta('a', ' how'), delta('a', ' HK'), delta('a', 'DF')]);
    assert.deepEqual(readTranscriptParts(segments), { text: 'Explain how HKDF', pendingLength: 16 });
  });

  it('replaces the pending words with the final transcript on completion', () => {
    const segments = replay([delta('a', ' Explain how HK DF'), completed('a', 'Explain how HKDF works.')]);
    assert.deepEqual(readTranscriptParts(segments), { text: 'Explain how HKDF works.', pendingLength: 0 });
  });

  it('keeps finished segments and marks only the newer ones as pending', () => {
    const segments = replay([completed('a', 'First thought.'), delta('b', ' Second')]);
    assert.deepEqual(readTranscriptParts(segments), { text: 'First thought. Second', pendingLength: 6 });
  });

  it('ignores a late delta for an segment that already completed', () => {
    const segments = replay([completed('a', 'Done.'), delta('a', ' extra')]);
    assert.equal(readTranscriptParts(segments).text, 'Done.');
  });

  it('keeps the segment order from commit even when its words arrive later', () => {
    const segments = replay([
      { type: 'input_audio_buffer.committed', item_id: 'a' },
      delta('b', ' later'),
      completed('a', 'Earlier.')
    ]);
    assert.equal(readTranscriptParts(segments).text, 'Earlier. later');
  });

  it('drops only the pending words when dictation is cancelled', () => {
    const segments = dropPendingSegments(replay([completed('a', 'Keep this.'), delta('b', ' drop this')]));
    assert.deepEqual(readTranscriptParts(segments), { text: 'Keep this.', pendingLength: 0 });
  });
});
