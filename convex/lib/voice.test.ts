import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildRealtimeSecretRequest, buildTranscriptionHints, readAudioMediaType } from './voice';
import { REALTIME_TRANSCRIPTION_MODEL_ID } from './voice';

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
