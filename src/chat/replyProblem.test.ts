import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CHAT_UNAVAILABLE_MESSAGE } from '../../convex/lib/chat';
import { readSpendMessage } from '../../convex/lib/spendMessages';
import { readReplyNotice, readReplyProblem } from './replyProblem';

const CUT_OFF = { kind: 'cut off', message: 'The reply was cut off.' };

describe('readReplyProblem', () => {
  it('reads a stream the browser lost as a cut-off reply, whatever the browser called it', () => {
    for (const message of [
      'network error',
      'Load failed',
      'Failed to fetch',
      'NetworkError when attempting to fetch resource.'
    ]) {
      assert.deepEqual(readReplyProblem({ code: 'TypeError', message }), CUT_OFF);
    }
  });

  it('reads a gateway timeout or a reply it could not parse as a cut-off reply', () => {
    const timeout = { code: 'AI_APICallError', message: 'An error occurred with your deployment', statusCode: 504 };
    assert.deepEqual(readReplyProblem(timeout), CUT_OFF);
    assert.deepEqual(readReplyProblem({ code: 'AI_TypeValidationError', message: 'Type validation failed' }), CUT_OFF);
    assert.deepEqual(readReplyProblem('network error'), CUT_OFF);
  });

  it('keeps the messages the chat server writes for people', () => {
    const allowanceUsedMessage = readSpendMessage({ kind: 'allowance_used', plan: 'free', resetsAt: 0 }) ?? '';
    const blocked = { code: 'AI_APICallError', message: allowanceUsedMessage, statusCode: 402 };
    assert.deepEqual(readReplyProblem(blocked), { kind: 'server', message: allowanceUsedMessage });
    const unavailable = { code: 'unknown', message: CHAT_UNAVAILABLE_MESSAGE };
    assert.deepEqual(readReplyProblem(unavailable), { kind: 'server', message: CHAT_UNAVAILABLE_MESSAGE });
  });
});

describe('readReplyNotice', () => {
  it('marks a stored reply that was cut off when the chat is opened again', () => {
    const storedStatus = { type: 'complete', reason: 'unknown' } as const;
    assert.deepEqual(readReplyNotice({ status: storedStatus, custom: { isCutOff: true } }), CUT_OFF);
  });

  it('says nothing under a whole reply or one still being written', () => {
    assert.equal(readReplyNotice({ status: { type: 'complete', reason: 'stop' }, custom: {} }), null);
    assert.equal(readReplyNotice({ status: { type: 'running' }, custom: { isCutOff: true } }), null);
  });

  it('reads a live stream error the same way as before', () => {
    const lostStream = {
      type: 'incomplete',
      reason: 'error',
      error: { code: 'TypeError', message: 'network error' }
    } as const;
    assert.deepEqual(readReplyNotice({ status: lostStream, custom: undefined }), CUT_OFF);
  });
});
