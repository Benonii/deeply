import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readTurnRateMessage } from './chat';

describe('readTurnRateMessage', () => {
  it('names the wait in whole seconds, rounded up', () => {
    assert.equal(readTurnRateMessage(5_400), 'That is a lot at once. Try again in 6 seconds.');
  });

  it('never asks for less than one second', () => {
    assert.equal(readTurnRateMessage(0), 'That is a lot at once. Try again in 1 second.');
  });
});
