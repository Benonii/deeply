import type { CaseKind, CaseResult, Confusion, Score } from './types';

const EMPTY_CONFUSION: Confusion = {
  failCaught: 0,
  failMissed: 0,
  passFlagged: 0,
  passKept: 0,
  failErrored: 0,
  passErrored: 0
};

const ratio = (numerator: number, denominator: number) => (denominator === 0 ? null : numerator / denominator);

function countConfusion(caseResults: CaseResult[]): Confusion {
  const confusion = { ...EMPTY_CONFUSION };
  for (const caseResult of caseResults) {
    if (caseResult.expected === 'fail' && caseResult.got === 'fail') confusion.failCaught += 1;
    if (caseResult.expected === 'fail' && caseResult.got === 'pass') confusion.failMissed += 1;
    if (caseResult.expected === 'fail' && caseResult.got === 'error') confusion.failErrored += 1;
    if (caseResult.expected === 'pass' && caseResult.got === 'fail') confusion.passFlagged += 1;
    if (caseResult.expected === 'pass' && caseResult.got === 'pass') confusion.passKept += 1;
    if (caseResult.expected === 'pass' && caseResult.got === 'error') confusion.passErrored += 1;
  }
  return confusion;
}

function countByKind(caseResults: CaseResult[]): Record<CaseKind, { total: number; correct: number }> {
  const counts = { clear: { total: 0, correct: 0 }, borderline: { total: 0, correct: 0 } };
  for (const caseResult of caseResults) {
    counts[caseResult.kind].total += 1;
    if (isAgreement(caseResult)) counts[caseResult.kind].correct += 1;
  }
  return counts;
}

export function isAgreement(caseResult: CaseResult): boolean {
  return caseResult.got === caseResult.expected;
}

export function scoreResults(caseResults: CaseResult[]): Score {
  const confusion = countConfusion(caseResults);
  const correct = confusion.failCaught + confusion.passKept;
  return {
    total: caseResults.length,
    correct,
    errors: confusion.failErrored + confusion.passErrored,
    accuracy: ratio(correct, caseResults.length) ?? 0,
    failPrecision: ratio(confusion.failCaught, confusion.failCaught + confusion.passFlagged),
    failRecall: ratio(confusion.failCaught, confusion.failCaught + confusion.failMissed + confusion.failErrored),
    confusion,
    accuracyByKind: countByKind(caseResults)
  };
}

export function listDisagreements(caseResults: CaseResult[]): CaseResult[] {
  return caseResults.filter((caseResult) => !isAgreement(caseResult));
}
