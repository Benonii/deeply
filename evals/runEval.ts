import { evaluateCase } from './evaluate';
import { listDisagreements, scoreResults } from './score';

import type { EvalReport, RunEvalInput } from './types';

async function mapWithConcurrency<Item, Result>(
  inputs: Item[],
  concurrency: number,
  work: (input: Item) => Promise<Result>
): Promise<Result[]> {
  const outputs: Result[] = new Array(inputs.length);
  let next = 0;
  const runWorker = async () => {
    while (next < inputs.length) {
      const index = next;
      next += 1;
      outputs[index] = await work(inputs[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(concurrency, inputs.length)) }, runWorker));
  return outputs;
}

export async function runEval({ target, cases, judge, concurrency, onResult }: RunEvalInput): Promise<EvalReport> {
  const startedAt = new Date().toISOString();
  const caseResults = await mapWithConcurrency(cases, concurrency, async (prepared) => {
    const caseResult = await evaluateCase(target, prepared, judge);
    onResult?.(caseResult);
    return caseResult;
  });
  return {
    checkId: target.check.checkId,
    checkVersion: target.check.version,
    judge: judge.name,
    knownLimit: target.knownLimit,
    startedAt,
    score: scoreResults(caseResults),
    costUSD: caseResults.reduce((total, caseResult) => total + (caseResult.costUSD ?? 0), 0),
    tokens: {
      inputTokens: caseResults.reduce((total, caseResult) => total + (caseResult.inputTokens ?? 0), 0),
      outputTokens: caseResults.reduce((total, caseResult) => total + (caseResult.outputTokens ?? 0), 0)
    },
    disagreements: listDisagreements(caseResults),
    caseResults
  };
}
