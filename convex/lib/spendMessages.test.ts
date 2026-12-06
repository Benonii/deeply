import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CAP_REACHED_MESSAGE, NEEDS_CARD_MESSAGE, PAST_DUE_MESSAGE } from './spendMessages';
import { readSpendMessage } from './spendMessages';

describe('readSpendMessage', () => {
  it('says nothing when the user may spend, free or by card', () => {
    assert.equal(readSpendMessage({ kind: 'allowed', payer: 'free' }), null);
    assert.equal(readSpendMessage({ kind: 'allowed', payer: 'card' }), null);
  });

  it('tells a user whose free start is gone to add a card', () => {
    assert.equal(readSpendMessage({ kind: 'needs_card' }), NEEDS_CARD_MESSAGE);
  });

  it('tells a user at the cap to raise it', () => {
    assert.equal(readSpendMessage({ kind: 'cap_reached', capMicros: 10_000_000 }), CAP_REACHED_MESSAGE);
  });

  it('tells a user whose payment failed to update the card', () => {
    assert.equal(readSpendMessage({ kind: 'past_due' }), PAST_DUE_MESSAGE);
  });
});
