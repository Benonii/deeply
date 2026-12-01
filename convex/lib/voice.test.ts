import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildTranscriptionHints, readAudioMediaType } from './voice';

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
