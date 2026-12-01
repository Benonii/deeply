import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatElapsed, insertTranscript, pickRecordingMimeType, readMicrophoneErrorMessage } from './voiceText';
import { MICROPHONE_BLOCKED_MESSAGE, MICROPHONE_FAILED_MESSAGE, MICROPHONE_MISSING_MESSAGE } from './voiceText';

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
    assert.deepEqual(insertion, { text: 'Explain HKDF.', caret: 13 });
  });

  it('adds a space between existing words and the dictated text', () => {
    const insertion = insertTranscript({ text: 'Quick question:', start: 15, end: 15 }, 'what is GF(2^128)?');
    assert.deepEqual(insertion, { text: 'Quick question: what is GF(2^128)?', caret: 34 });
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
