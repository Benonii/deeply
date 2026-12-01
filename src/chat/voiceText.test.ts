import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatElapsed, insertTranscript, pickRecordingMimeType, readMicrophoneErrorMessage } from './voiceText';
import { MICROPHONE_BLOCKED_MESSAGE, MICROPHONE_FAILED_MESSAGE, MICROPHONE_MISSING_MESSAGE } from './voiceText';
import { followCaret, placeLiveText, relocateLiveRange } from './voiceText';

const namedError = (name: string) => Object.assign(new Error('microphone'), { name });

describe('pickRecordingMimeType', () => {
  it('prefers webm with opus where Chrome and Firefox record it', () => {
    assert.equal(
      pickRecordingMimeType(() => true),
      'audio/webm;codecs=opus'
    );
  });

  it('falls back to mp4 on Safari, which cannot record webm', () => {
    assert.equal(
      pickRecordingMimeType((mimeType) => mimeType === 'audio/mp4'),
      'audio/mp4'
    );
  });

  it('returns null when no known type is supported so the browser picks its own', () => {
    assert.equal(
      pickRecordingMimeType(() => false),
      null
    );
  });
});

describe('insertTranscript', () => {
  it('fills an empty composer with the transcript and puts the caret at its end', () => {
    const insertion = insertTranscript({ text: '', start: 0, end: 0 }, ' Explain HKDF. ');
    assert.deepEqual(insertion, { text: 'Explain HKDF.', caret: 13, transcriptEnd: 13 });
  });

  it('adds a space between existing words and the dictated text', () => {
    const insertion = insertTranscript({ text: 'Quick question:', start: 15, end: 15 }, 'what is GF(2^128)?');
    assert.deepEqual(insertion, { text: 'Quick question: what is GF(2^128)?', caret: 34, transcriptEnd: 34 });
  });

  it('inserts at the caret in the middle of a draft without a space before punctuation', () => {
    const insertion = insertTranscript({ text: 'Why does AES-GCM?', start: 16, end: 16 }, 'need a nonce');
    assert.equal(insertion.text, 'Why does AES-GCM need a nonce?');
    assert.equal(insertion.caret, 29);
  });

  it('adds a space before a following word', () => {
    const insertion = insertTranscript({ text: 'Explain please', start: 7, end: 7 }, 'HKDF');
    assert.equal(insertion.text, 'Explain HKDF please');
  });

  it('replaces a selected range with the transcript', () => {
    const insertion = insertTranscript({ text: 'Explain this part please', start: 8, end: 17 }, 'the info parameter');
    assert.equal(insertion.text, 'Explain the info parameter please');
  });

  it('keeps an existing line break before the transcript without adding a space', () => {
    const insertion = insertTranscript({ text: 'First line\n', start: 11, end: 11 }, 'second line');
    assert.equal(insertion.text, 'First line\nsecond line');
  });
});

describe('placeLiveText', () => {
  it('grows the dictated words in place as more arrive, keeping the draft around them', () => {
    const draft = 'Quick question: please';
    const first = placeLiveText(draft, { start: 15, end: 15 }, { text: 'Explain', pendingLength: 7 });
    assert.equal(first.text, 'Quick question: Explain please');
    const second = placeLiveText(first.text, first.range, { text: 'Explain how HKDF', pendingLength: 16 });
    assert.equal(second.text, 'Quick question: Explain how HKDF please');
    assert.deepEqual(second.pendingRange, { start: 16, end: 32 });
  });

  it('marks only the words still being heard as pending', () => {
    const placement = placeLiveText('', { start: 0, end: 0 }, { text: 'Done part. Still going', pendingLength: 11 });
    assert.equal(placement.text.slice(placement.pendingRange.start, placement.pendingRange.end), 'Still going');
  });

  it('leaves the draft as it was when the dictated words are taken away', () => {
    const draft = 'Quick question: please';
    const live = placeLiveText(draft, { start: 15, end: 15 }, { text: 'Explain HKDF', pendingLength: 12 });
    const removed = placeLiveText(live.text, live.range, { text: '', pendingLength: 0 });
    assert.equal(removed.text, draft);
  });
});

describe('relocateLiveRange', () => {
  it('finds the dictated words again after the learner typed before them', () => {
    const range = relocateLiveRange('Hi! Explain HKDF', { start: 0, end: 12 }, 'Explain HKDF');
    assert.deepEqual(range, { start: 4, end: 16 });
  });

  it('continues at the end when the dictated words were deleted', () => {
    assert.deepEqual(relocateLiveRange('new text', { start: 0, end: 4 }, 'gone'), { start: 8, end: 8 });
  });
});

describe('followCaret', () => {
  const draft = 'Hi! Explain and more';
  const previousRange = { start: 4, end: 12 };
  const placement = placeLiveText(draft, previousRange, { text: 'Explain how HKDF', pendingLength: 16 });

  it('keeps the caret where the learner put it before the dictated words', () => {
    assert.equal(followCaret(2, previousRange, placement), 2);
    assert.equal(followCaret(4, previousRange, placement), 4);
  });

  it('follows the first words into an empty composer', () => {
    const firstPlacement = placeLiveText('', { start: 0, end: 0 }, { text: 'Explain', pendingLength: 7 });
    assert.equal(followCaret(0, { start: 0, end: 0 }, firstPlacement), 7);
  });

  it('rides along at the end of the dictated words while they grow', () => {
    assert.equal(followCaret(11, previousRange, placement), 20);
  });

  it('shifts a caret after the dictated words by how much they grew', () => {
    assert.equal(followCaret(16, previousRange, placement), 25);
  });
});

describe('readMicrophoneErrorMessage', () => {
  it('names a blocked permission plainly', () => {
    assert.equal(readMicrophoneErrorMessage(namedError('NotAllowedError')), MICROPHONE_BLOCKED_MESSAGE);
  });

  it('names a missing microphone plainly', () => {
    assert.equal(readMicrophoneErrorMessage(namedError('NotFoundError')), MICROPHONE_MISSING_MESSAGE);
  });

  it('falls back to a general message for anything else', () => {
    assert.equal(readMicrophoneErrorMessage('boom'), MICROPHONE_FAILED_MESSAGE);
  });
});

describe('formatElapsed', () => {
  it('shows minutes and zero-padded seconds', () => {
    assert.equal(formatElapsed(0), '0:00');
    assert.equal(formatElapsed(7.9), '0:07');
    assert.equal(formatElapsed(240), '4:00');
  });
});
