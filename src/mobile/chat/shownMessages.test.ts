import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { REPLY_CUT_OFF_MESSAGE } from '../../chat/replyProblem';
import { listShownMessages, readReplyNotice } from './shownMessages';

import type { LiveTurn, ShownMessage } from '../types';

const createMessage = (id: string, role: ShownMessage['role']): ShownMessage => ({
  id,
  role,
  parts: [{ type: 'text', text: id }]
});

const earlier = createMessage('earlier', 'assistant');

const question = createMessage('question', 'user');

const reply = createMessage('reply', 'assistant');

const turn: LiveTurn = {
  question,
  previousMessage: earlier,
  reply,
  status: 'streaming',
  problem: null,
  canRetry: false
};

const readIDs = (messages: ShownMessage[]) => messages.map((message) => message.id);

describe('listShownMessages', () => {
  it('shows the question once, whether or not the server has it yet', () => {
    assert.deepEqual(readIDs(listShownMessages([earlier], turn)), ['earlier', 'question', 'reply']);
    assert.deepEqual(readIDs(listShownMessages([earlier, question], turn)), ['earlier', 'question', 'reply']);
  });

  it('keeps the finished reply on screen until the server has saved it', () => {
    const finished: LiveTurn = { ...turn, status: 'finished' };
    assert.deepEqual(readIDs(listShownMessages([earlier, question], finished)), ['earlier', 'question', 'reply']);
    const saved = [earlier, question, { ...reply }];
    assert.equal(listShownMessages(saved, finished), saved);
  });

  it('replaces a cut-off reply while its question is sent again', () => {
    const cutOff = { ...createMessage('cut-off', 'assistant'), metadata: { isCutOff: true } };
    const retried: LiveTurn = { ...turn, reply: null };
    assert.deepEqual(readIDs(listShownMessages([earlier, question, cutOff], retried)), ['earlier', 'question']);
  });
});

describe('readReplyNotice', () => {
  it('offers a retry for a saved reply that was cut off', () => {
    const cutOff = { ...reply, metadata: { isCutOff: true } };
    assert.deepEqual(readReplyNotice([question, cutOff], null), { message: REPLY_CUT_OFF_MESSAGE, canRetry: true });
  });

  it('says nothing about a reply the person stopped', () => {
    const cutOff = { ...reply, metadata: { isCutOff: true } };
    assert.equal(readReplyNotice([question, cutOff], { ...turn, status: 'stopped' }), null);
  });

  it('shows why the server refused, without a retry', () => {
    const refused: LiveTurn = { ...turn, reply: null, status: 'failed', problem: 'No messages left today.' };
    assert.deepEqual(readReplyNotice([], refused), { message: 'No messages left today.', canRetry: false });
  });
});
