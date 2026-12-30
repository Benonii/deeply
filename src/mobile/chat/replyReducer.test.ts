import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { applyReplyChunk } from './replyReducer';

import type { ReplyChunk, ShownMessage } from '../types';

const EMPTY_REPLY: ShownMessage = { id: 'live-reply', role: 'assistant', parts: [] };

const readReply = (chunks: ReplyChunk[]) => chunks.reduce(applyReplyChunk, EMPTY_REPLY);

describe('applyReplyChunk', () => {
  it('builds text from its pieces and marks it done', () => {
    const reply = readReply([
      { type: 'start', messageId: 'reply' },
      { type: 'text-start', id: '0' },
      { type: 'text-delta', id: '0', delta: 'A cache ' },
      { type: 'text-delta', id: '0', delta: 'is a copy.' },
      { type: 'text-end', id: '0' }
    ]);
    assert.equal(reply.id, 'reply');
    assert.deepEqual(reply.parts, [{ type: 'text', streamId: '0', text: 'A cache is a copy.', state: 'done' }]);
  });

  it('adds to the newest text when a later step uses the same text id again', () => {
    const reply = readReply([
      { type: 'text-start', id: '0' },
      { type: 'text-delta', id: '0', delta: 'First.' },
      { type: 'text-end', id: '0' },
      { type: 'text-start', id: '0' },
      { type: 'text-delta', id: '0', delta: 'Second.' }
    ]);
    assert.deepEqual(
      reply.parts.map((part) => part.text),
      ['First.', 'Second.']
    );
  });

  it('keeps one card per tool call, from its input to its output', () => {
    const reply = readReply([
      { type: 'tool-input-start', toolCallId: 'call', toolName: 'draw_table' },
      { type: 'tool-input-available', toolCallId: 'call', toolName: 'draw_table', input: { title: 'Costs' } },
      { type: 'tool-output-available', toolCallId: 'call', output: { kind: 'drawn' } }
    ]);
    assert.deepEqual(reply.parts, [
      {
        type: 'tool-draw_table',
        toolCallId: 'call',
        state: 'output-available',
        input: { title: 'Costs' },
        output: { kind: 'drawn' }
      }
    ]);
  });

  it('leaves out thinking and passing data', () => {
    const reply = readReply([
      { type: 'reasoning-start', id: '1' },
      { type: 'data-title', data: 'x', transient: true },
      { type: 'data-sub-course', data: { chatId: 'chat', topic: 'Hashing' } }
    ]);
    assert.deepEqual(
      reply.parts.map((part) => part.type),
      ['data-sub-course']
    );
  });
});
