import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildChatRequestBody } from './chatRequest';

const question = { id: 'question', role: 'user', parts: [{ type: 'text' }] };
const answer = { id: 'answer', role: 'assistant', parts: [{ type: 'text' }] };
const resent = { id: 'resent', role: 'user', parts: [{ type: 'text' }] };

describe('buildChatRequestBody', () => {
  it('names the message the new one follows, so the server can drop a turn the screen no longer shows', () => {
    const body = buildChatRequestBody('chat-1', [question, answer, resent], 'device-1');
    assert.equal(body.parentMessageId, 'answer');
    assert.equal(body.message, resent);
  });

  it('sends no parent for the first message of a chat', () => {
    assert.equal(buildChatRequestBody('chat-1', [resent], 'device-1').parentMessageId, null);
  });
});
