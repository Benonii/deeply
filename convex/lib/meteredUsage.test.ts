import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { sumMeteredUsage } from './meteredUsage';

describe('sumMeteredUsage', () => {
  it('has nothing to sum when no step finished', () => {
    assert.equal(sumMeteredUsage([]), null);
  });

  it('adds the tokens of every finished step of a stopped turn', () => {
    const toolStep = { inputTokens: 4284, inputTokenDetails: { cacheReadTokens: 0 }, outputTokens: 40 };
    const answerStep = { inputTokens: 4400, inputTokenDetails: { cacheReadTokens: 4224 }, outputTokens: 212 };
    assert.deepEqual(sumMeteredUsage([toolStep, answerStep]), {
      inputTokens: 8684,
      inputTokenDetails: { cacheReadTokens: 4224, cacheWriteTokens: undefined },
      outputTokens: 252
    });
  });

  it('keeps a count the provider never reported unknown rather than zero', () => {
    const summed = sumMeteredUsage([{ inputTokens: 10, outputTokens: 2 }]);
    assert.equal(summed?.inputTokenDetails?.cacheWriteTokens, undefined);
    assert.equal(summed?.outputTokens, 2);
  });
});
