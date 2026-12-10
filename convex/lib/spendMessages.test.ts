import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readSpendMessage } from './spendMessages';

const resetsAt = Date.UTC(2026, 11, 14);

describe('readSpendMessage', () => {
  it('says nothing while the allowance lasts', () => {
    assert.equal(readSpendMessage({ kind: 'allowed' }), null);
  });

  it('names the free allowance and the Monday reset', () => {
    assert.equal(
      readSpendMessage({ kind: 'allowance_used', plan: 'free', resetsAt }),
      "You've used this week's free allowance. It resets Monday."
    );
  });

  it('names the paid plan whose allowance ran out', () => {
    assert.equal(
      readSpendMessage({ kind: 'allowance_used', plan: 'plus', resetsAt }),
      "You've used this week's Plus allowance. It resets Monday."
    );
    assert.equal(
      readSpendMessage({ kind: 'allowance_used', plan: 'pro', resetsAt }),
      "You've used this week's Pro allowance. It resets Monday."
    );
  });
});
