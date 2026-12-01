import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { recordWithdrawnIds, syncShownMessages } from './liveSync';

import type { UIMessage } from 'ai';

function message(id: string, role: 'user' | 'assistant', text: string): UIMessage {
  return { id, role, parts: [{ type: 'text', text }] };
}

const question = message('question', 'user', 'What is XOR?');
const answer = message('answer', 'assistant', 'Exclusive or.');
const cancelled = message('cancelled', 'user', 'What does this image show?');
const cancelledReply = message('cancelled-reply', 'assistant', 'FIRST, it shows 1011 XOR 0110.');
const otherDevice = message('other-device', 'user', 'Asked on the phone');

function readIds(messages: UIMessage[]): string[] {
  return messages.map((shown) => shown.id);
}

describe('syncShownMessages', () => {
  it('adds messages sent from another device', () => {
    const shown = [question, answer];
    const synced = syncShownMessages({
      shown,
      latest: [question, answer, otherDevice],
      previousLatestIds: readIds(shown),
      withdrawnIds: new Set()
    });
    assert.deepEqual(readIds(synced), ['question', 'answer', 'other-device']);
  });

  it('does not put back a question that Stop took back into the composer, nor the reply to it', () => {
    const everShownIds = new Set<string>();
    const withdrawnIds = new Set<string>();
    recordWithdrawnIds(everShownIds, withdrawnIds, ['question', 'answer', 'cancelled']);
    recordWithdrawnIds(everShownIds, withdrawnIds, ['question', 'answer']);
    const shown = [question, answer];
    const synced = syncShownMessages({
      shown,
      latest: [question, answer, cancelled, cancelledReply],
      previousLatestIds: readIds(shown),
      withdrawnIds
    });
    assert.equal(synced, shown);
  });

  it('removes a turn another device withdrew, and keeps messages that only scrolled out of the window', () => {
    const shown = [question, answer, cancelled, cancelledReply];
    const synced = syncShownMessages({
      shown,
      latest: [answer, otherDevice],
      previousLatestIds: readIds(shown),
      withdrawnIds: new Set()
    });
    assert.deepEqual(readIds(synced), ['question', 'answer', 'other-device']);
  });

  it('changes nothing when the stored chat matches the screen', () => {
    const shown = [question, answer];
    const synced = syncShownMessages({ shown, latest: shown, previousLatestIds: [], withdrawnIds: new Set() });
    assert.equal(synced, shown);
  });
});
