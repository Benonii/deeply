import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readReplyChunks } from './eventStream';

const START = 'data: {"type":"start","messageId":"reply"}\n\n';

const TEXT = 'data: {"type":"text-delta","id":"0","delta":"Hello"}\n\n';

describe('readReplyChunks', () => {
  it('waits for the rest of an event that arrived in half', () => {
    const half = START + TEXT.slice(0, 20);
    const first = readReplyChunks(half, 0);
    assert.deepEqual(
      first.chunks.map((chunk) => chunk.type),
      ['start']
    );
    const second = readReplyChunks(START + TEXT, first.readTo);
    assert.deepEqual(second.chunks, [{ type: 'text-delta', id: '0', delta: 'Hello' }]);
    assert.deepEqual(readReplyChunks(START + TEXT, second.readTo).chunks, []);
  });

  it('skips the end marker, keep-alive lines and events it cannot read', () => {
    const streamText = `: keep-alive\n\ndata: not json\n\n${TEXT}data: [DONE]\n\n`;
    assert.equal(readReplyChunks(streamText, 0).chunks.length, 1);
  });
});
