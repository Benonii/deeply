import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildRealtimeSecretRequest, buildTranscriptionHints, readAudioMediaType } from './voice';
import { REALTIME_TRANSCRIPTION_MODEL_ID } from './voice';
import { estimateAudioSeconds, RECORDED_BYTES_PER_SECOND, VOICE_MAX_SECONDS } from './voice';

function buildWav(seconds: number, sampleRate: number): Uint8Array {
  const dataBytes = seconds * sampleRate * 2;
  const view = new DataView(new ArrayBuffer(44 + dataBytes));
  const writeTag = (offset: number, tag: string) => {
    for (const [index, character] of [...tag].entries()) view.setUint8(offset + index, character.charCodeAt(0));
  };
  writeTag(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeTag(8, 'WAVE');
  writeTag(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeTag(36, 'data');
  view.setUint32(40, dataBytes, true);
  return new Uint8Array(view.buffer);
}

describe('readAudioMediaType', () => {
  it('drops the codec parameter Chrome adds to webm recordings', () => {
    assert.equal(readAudioMediaType('audio/webm;codecs=opus'), 'audio/webm');
  });

  it('accepts the mp4 audio Safari records', () => {
    assert.equal(readAudioMediaType('audio/mp4'), 'audio/mp4');
  });

  it('treats a webm labelled as video as audio', () => {
    assert.equal(readAudioMediaType('video/webm; codecs="opus"'), 'audio/webm');
  });

  it('rejects anything that is not audio', () => {
    assert.equal(readAudioMediaType('application/json'), null);
    assert.equal(readAudioMediaType(null), null);
  });
});

describe('buildTranscriptionHints', () => {
  it('gives no hints outside a course', () => {
    assert.equal(buildTranscriptionHints(null), null);
  });

  it('names the course and its glossary terms so technical words come out right', () => {
    const hints = buildTranscriptionHints({
      title: 'Split custody secret storage',
      terms: ['HKDF', 'AES-GCM', 'GF(2^128)']
    });
    assert.deepEqual(hints?.keywords, ['HKDF', 'AES-GCM', 'GF(2^128)']);
    assert.match(hints?.prompt ?? '', /Split custody secret storage/);
    assert.match(hints?.prompt ?? '', /HKDF, AES-GCM, GF\(2\^128\)/);
  });

  it('drops blank, duplicate and overlong terms and caps the list', () => {
    const terms = ['HKDF', 'hkdf', ' ', 'x'.repeat(61), ...Array.from({ length: 60 }, (_, index) => `term ${index}`)];
    const hints = buildTranscriptionHints({ title: 'Course', terms });
    assert.equal(hints?.keywords[0], 'HKDF');
    assert.equal(hints?.keywords.length, 40);
    assert.ok(!hints?.keywords.includes('hkdf'));
  });
});

describe('buildRealtimeSecretRequest', () => {
  it('asks for a short lived live transcription session that never answers back', () => {
    const request = buildRealtimeSecretRequest(null);
    assert.equal(request.session.type, 'transcription');
    assert.equal(request.session.audio.input.transcription.model, REALTIME_TRANSCRIPTION_MODEL_ID);
    assert.equal(request.session.audio.input.turn_detection, null);
    assert.ok(request.expires_after.seconds <= 120);
    assert.equal(request.session.audio.input.transcription.prompt, undefined);
  });

  it('carries the course prompt and terms into the live session', () => {
    const hints = buildTranscriptionHints({ title: 'Key derivation', terms: ['HKDF', 'PBKDF2'] });
    const request = buildRealtimeSecretRequest(hints);
    assert.equal(request.session.audio.input.transcription.prompt, hints?.prompt);
    assert.deepEqual(request.session.audio.input.transcription.keywords, ['HKDF', 'PBKDF2']);
  });
});

describe('estimateAudioSeconds', () => {
  it('reads the exact length of a wav file from its header', () => {
    assert.equal(estimateAudioSeconds(buildWav(3, 16_000), 'audio/wav'), 3);
  });

  it('estimates a compressed browser recording from its size at the recorder bit rate', () => {
    const tenSeconds = new Uint8Array(10 * RECORDED_BYTES_PER_SECOND);
    assert.equal(estimateAudioSeconds(tenSeconds, 'audio/webm'), 10);
  });

  it('falls back to the size estimate when a wav header is broken', () => {
    const broken = new Uint8Array(2 * RECORDED_BYTES_PER_SECOND);
    assert.equal(estimateAudioSeconds(broken, 'audio/wav'), 2);
  });

  it('never estimates longer than the longest recording the app allows', () => {
    const huge = new Uint8Array(4_000_000);
    assert.equal(estimateAudioSeconds(huge, 'audio/ogg'), VOICE_MAX_SECONDS);
  });
});
