import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { encodeBase64, resampleToPcm16 } from './realtimeAudio';

describe('resampleToPcm16', () => {
  it('halves 48 kHz microphone audio down to the 24 kHz the transcriber reads', () => {
    const samples = Float32Array.from({ length: 480 }, (_, index) => Math.sin(index / 10));
    const pcm = resampleToPcm16(samples, 48_000, 24_000);
    assert.equal(pcm.length, 240);
    assert.equal(pcm[10], Math.round(Math.sin(2) * 0x7fff));
  });

  it('clips loud samples instead of wrapping them around', () => {
    const pcm = resampleToPcm16(Float32Array.from([1.5, -1.5]), 24_000, 24_000);
    assert.deepEqual(Array.from(pcm), [0x7fff, -0x7fff]);
  });

  it('interpolates between samples when the rates do not divide evenly', () => {
    const pcm = resampleToPcm16(Float32Array.from([0, 0.5, 1, 0.5]), 44_100, 24_000);
    assert.equal(pcm.length, 2);
    assert.ok((pcm[1] ?? 0) > 0x7fff * 0.5);
  });
});

describe('encodeBase64', () => {
  it('sends little endian 16 bit samples', () => {
    assert.equal(encodeBase64(Int16Array.from([1, -1])), 'AQD//w==');
  });
});
