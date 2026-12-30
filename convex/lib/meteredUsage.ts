import type { MeteredUsage } from './types';

function addTokens(first: number | undefined, second: number | undefined): number | undefined {
  if (first === undefined && second === undefined) return undefined;
  return (first ?? 0) + (second ?? 0);
}

function addUsage(total: MeteredUsage, usage: MeteredUsage): MeteredUsage {
  return {
    inputTokens: addTokens(total.inputTokens, usage.inputTokens),
    inputTokenDetails: {
      cacheReadTokens: addTokens(total.inputTokenDetails?.cacheReadTokens, usage.inputTokenDetails?.cacheReadTokens),
      cacheWriteTokens: addTokens(total.inputTokenDetails?.cacheWriteTokens, usage.inputTokenDetails?.cacheWriteTokens)
    },
    outputTokens: addTokens(total.outputTokens, usage.outputTokens)
  };
}

export function sumMeteredUsage(usages: MeteredUsage[]): MeteredUsage | null {
  const [first, ...rest] = usages;
  if (!first) return null;
  return rest.reduce(addUsage, addUsage({}, first));
}
