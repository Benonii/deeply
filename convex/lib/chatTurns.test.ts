import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildChatContext } from '../chat/context';
import { readWithdrawnTail } from './chatTurns';

import type { ChatContextInput } from '../chat/types';
import type { StoredChatRow } from './types';

function row(index: number, role: 'user' | 'assistant', text: string): StoredChatRow & { clientMessageId: string } {
  return {
    id: `row-${index}`,
    clientMessageId: `client-${index}`,
    role,
    parts: [{ type: 'text', text }],
    createdAt: index
  };
}

const opening = [row(1, 'user', 'What is HKDF?'), row(2, 'assistant', 'A key derivation function.')];

const cancelledQuestion = row(3, 'user', 'What is info in HKDF? Start with FIRST.');

const cancelledReply = row(4, 'assistant', 'FIRST, info is a label.');

const resentQuestion = row(5, 'user', 'Why is it in binary?');

function input(history: StoredChatRow[]): ChatContextInput {
  return {
    course: null,
    request: null,
    pane: null,
    mastery: [],
    attempts: [],
    explainBacks: [],
    memory: null,
    history,
    images: []
  };
}

function readUserTexts(history: StoredChatRow[]): string[] {
  return buildChatContext(input(history))
    .messages.filter((message) => message.role === 'user')
    .map((message) => String(message.content));
}

describe('readWithdrawnTail', () => {
  it('withdraws the turn a cancelled run left after the message the client resends from', () => {
    const stored = [...opening, cancelledQuestion, cancelledReply];
    assert.deepEqual(readWithdrawnTail(stored, 'client-2'), [cancelledQuestion, cancelledReply]);
  });

  it('withdraws a cancelled question that got no reply', () => {
    assert.deepEqual(readWithdrawnTail([...opening, cancelledQuestion], 'client-2'), [cancelledQuestion]);
  });

  it('matches a parent loaded from history by its stored id', () => {
    assert.deepEqual(readWithdrawnTail([...opening, cancelledQuestion], 'row-2'), [cancelledQuestion]);
  });

  it('withdraws the first question of a chat when the client resends it as the first message', () => {
    assert.deepEqual(readWithdrawnTail([cancelledQuestion], null), [cancelledQuestion]);
  });

  it('keeps everything when the client already shows the newest stored message', () => {
    assert.deepEqual(readWithdrawnTail([...opening, cancelledQuestion, cancelledReply], 'client-4'), []);
  });

  it('keeps everything when the parent is not stored, so an unknown view never deletes history', () => {
    assert.deepEqual(readWithdrawnTail([...opening, cancelledQuestion], 'client-unknown'), []);
  });

  it('never withdraws more than one unanswered turn', () => {
    assert.deepEqual(readWithdrawnTail([...opening, cancelledQuestion, cancelledReply], null), []);
    assert.deepEqual(readWithdrawnTail([...opening, cancelledQuestion, cancelledReply], 'client-1'), []);
  });
});

describe('a resend after a cancelled run', () => {
  it('makes the resent question the only new question the model sees, and the last one', () => {
    const stored = [...opening, cancelledQuestion, cancelledReply];
    const withdrawn = new Set(readWithdrawnTail(stored, 'client-2'));
    const history = [...stored.filter((stored) => !withdrawn.has(stored)), resentQuestion];
    assert.deepEqual(readUserTexts(history), ['What is HKDF?', 'Why is it in binary?']);
  });
});
