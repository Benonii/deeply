import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { priceTranscription, priceUsage, readMeteredUsage } from './usagePrice';
import { retailMicrosForTranscription, retailMicrosForUsage, USAGE_MARKUP } from './usagePrice';

const fullHistoryWarm = { inputTokens: 10348, inputTokenDetails: { cacheReadTokens: 10345 }, outputTokens: 141 };
const firstMessageCold = { inputTokens: 4284, inputTokenDetails: { cacheReadTokens: 0 }, outputTokens: 312 };
const historyWithImageWarm = { inputTokens: 10911, inputTokenDetails: { cacheReadTokens: 10908 }, outputTokens: 116 };

describe('priceUsage', () => {
  it('prices a warm full-history chat turn from its recorded usage', () => {
    assert.deepEqual(priceUsage('gpt-6-luna', fullHistoryWarm), { modelCostMicros: 174, retailMicros: 871 });
  });

  it('prices a cold first message from its recorded usage', () => {
    assert.deepEqual(priceUsage('gpt-6-luna', firstMessageCold), { modelCostMicros: 584, retailMicros: 2922 });
  });

  it('prices a warm turn with an image from its recorded usage', () => {
    assert.deepEqual(priceUsage('gpt-6-luna', historyWithImageWarm), { modelCostMicros: 167, retailMicros: 837 });
  });

  it('charges cache writes at the cache write price and not again as input', () => {
    const usage = { inputTokens: 5000, inputTokenDetails: { cacheReadTokens: 0, cacheWriteTokens: 4000 } };
    assert.deepEqual(priceUsage('gpt-6-luna', usage), { modelCostMicros: 600, retailMicros: 3000 });
  });

  it('prices the anthropic default model from its own row', () => {
    assert.deepEqual(priceUsage('claude-opus-5-5', firstMessageCold), {
      modelCostMicros: 23376,
      retailMicros: 116880
    });
  });

  it('prices an unknown model at the most expensive row', () => {
    assert.deepEqual(priceUsage('some-new-model', firstMessageCold), priceUsage('claude-opus-5-5', firstMessageCold));
  });

  it('treats missing token counts as zero', () => {
    assert.deepEqual(priceUsage('gpt-6-luna', {}), { modelCostMicros: 0, retailMicros: 0 });
  });

  it('marks retail up five times the model cost', () => {
    assert.equal(USAGE_MARKUP, 5);
    assert.equal(retailMicrosForUsage('gpt-6-luna', firstMessageCold), 584.4 * USAGE_MARKUP);
  });
});

describe('priceTranscription', () => {
  it('charges a minute of voice at the per-minute price with markup', () => {
    assert.deepEqual(priceTranscription(60), { modelCostMicros: 4500, retailMicros: 22500 });
  });

  it('charges the longest allowed recording', () => {
    assert.equal(retailMicrosForTranscription(240), 90000);
  });

  it('charges a short clip by the second', () => {
    assert.equal(retailMicrosForTranscription(7), 2625);
  });
});

describe('readMeteredUsage', () => {
  it('keeps only the token counts the meter prices', () => {
    const usage = {
      ...fullHistoryWarm,
      inputTokenDetails: { noCacheTokens: 3, cacheReadTokens: 10345, cacheWriteTokens: 0 },
      outputTokenDetails: { textTokens: 141, reasoningTokens: 0 },
      totalTokens: 10489,
      raw: { provider: 'openai' }
    };
    assert.deepEqual(readMeteredUsage(usage), {
      inputTokens: 10348,
      inputTokenDetails: { cacheReadTokens: 10345, cacheWriteTokens: 0 },
      outputTokens: 141
    });
  });
});
