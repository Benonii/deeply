import type { MeteredUsage, ModelPrice, UsageCharge } from './types';

export const USAGE_MARKUP = 5;

const TOKENS_PER_MILLION = 1_000_000;

export const TRANSCRIPTION_MICROS_PER_MINUTE = 4_500;

export const MODEL_PRICES: Record<string, ModelPrice> = {
  'gpt-6-luna': {
    inputMicrosPerMillion: 100_000,
    cachedInputMicrosPerMillion: 10_000,
    cacheWriteMicrosPerMillion: 125_000,
    outputMicrosPerMillion: 500_000
  },
  'claude-opus-5-5': {
    inputMicrosPerMillion: 4_000_000,
    cachedInputMicrosPerMillion: 200_000,
    cacheWriteMicrosPerMillion: 5_000_000,
    outputMicrosPerMillion: 20_000_000
  }
};

function computeCostTimesMillion(price: ModelPrice, usage: MeteredUsage): number {
  const cacheReadTokens = usage.inputTokenDetails?.cacheReadTokens ?? 0;
  const cacheWriteTokens = usage.inputTokenDetails?.cacheWriteTokens ?? 0;
  const uncachedTokens = Math.max(0, (usage.inputTokens ?? 0) - cacheReadTokens - cacheWriteTokens);
  return (
    uncachedTokens * price.inputMicrosPerMillion +
    cacheReadTokens * price.cachedInputMicrosPerMillion +
    cacheWriteTokens * price.cacheWriteMicrosPerMillion +
    (usage.outputTokens ?? 0) * price.outputMicrosPerMillion
  );
}

function computeHighestCostTimesMillion(usage: MeteredUsage): number {
  return Math.max(...Object.values(MODEL_PRICES).map((price) => computeCostTimesMillion(price, usage)));
}

function buildCharge(costTimesMillion: number): UsageCharge {
  return {
    modelCostMicros: Math.round(costTimesMillion / TOKENS_PER_MILLION),
    retailMicros: Math.round((costTimesMillion * USAGE_MARKUP) / TOKENS_PER_MILLION)
  };
}

export function priceUsage(modelID: string, usage: MeteredUsage): UsageCharge {
  const price = MODEL_PRICES[modelID];
  if (price) return buildCharge(computeCostTimesMillion(price, usage));
  console.warn(`usage price unknown model ${JSON.stringify({ modelID })}`);
  return buildCharge(computeHighestCostTimesMillion(usage));
}

export function retailMicrosForUsage(modelID: string, usage: MeteredUsage): number {
  return priceUsage(modelID, usage).retailMicros;
}

export function priceTranscription(durationSeconds: number): UsageCharge {
  const costTimesMillion = (Math.max(0, durationSeconds) * TRANSCRIPTION_MICROS_PER_MINUTE * TOKENS_PER_MILLION) / 60;
  return buildCharge(costTimesMillion);
}

export function retailMicrosForTranscription(durationSeconds: number): number {
  return priceTranscription(durationSeconds).retailMicros;
}

export function readMeteredUsage(usage: MeteredUsage): MeteredUsage {
  return {
    inputTokens: usage.inputTokens,
    inputTokenDetails: {
      cacheReadTokens: usage.inputTokenDetails?.cacheReadTokens,
      cacheWriteTokens: usage.inputTokenDetails?.cacheWriteTokens
    },
    outputTokens: usage.outputTokens
  };
}
