import { numberProblems } from './engineText';

import type { CheckResult, ModuleVerdict } from '../checks/types';

const CHECK_ID_COLUMN = 18;

export function describeResults(checkResults: CheckResult[]): string[] {
  return checkResults.map((checkResult) => {
    const verdict = checkResult.pass ? 'pass' : 'FAIL';
    const shadow = checkResult.mode === 'shadow' ? ', shadow so it cannot block' : '';
    const label = checkResult.pass ? 'note' : 'problem';
    const count =
      checkResult.problems.length > 0
        ? `, ${checkResult.problems.length} ${label}${checkResult.problems.length === 1 ? '' : 's'}`
        : '';
    return `  ${checkResult.checkId.padEnd(CHECK_ID_COLUMN)} ${verdict}${count}${shadow}`;
  });
}

export function listProblems(checkResults: CheckResult[]): string[] {
  return checkResults.flatMap((checkResult) =>
    checkResult.problems.map((problem) => `${checkResult.checkId} at ${problem.where}: ${problem.message}`)
  );
}

export function describeVerdict(verdict: ModuleVerdict, moduleId: string, attempt: number): string[] {
  if (verdict.kind === 'pass') return [`Module ${moduleId} passed every blocking check on attempt ${attempt}.`];
  const notes = ['Fix notes:', numberProblems(verdict.fixNotes)];
  if (verdict.kind === 'retry')
    return [
      `Module ${moduleId} failed on attempt ${attempt}. Nothing was stored.`,
      '',
      ...notes,
      '',
      'Rewrite only what these notes name, then call submit_module again with the fixed pack and a fresh submission.'
    ];
  return [
    `Module ${moduleId} still failed on attempt ${attempt}, so it is stored and marked unverified.`,
    '',
    ...notes,
    '',
    'The course can publish with it. Send a fixed pack whenever you have one and the mark comes off.'
  ];
}

const BROKEN_CODE_NOTE =
  'A runnable block still fails in the browser, so the module stays out of the course until it runs.';

const REPEATED_QUESTION_NOTE =
  'A question still repeats another one and the module cannot do without it, so the module stays out of the course until you replace that question.';

export function describeRewritesLeft(rewritesLeft: number, checkResults: CheckResult[]): string {
  if (rewritesLeft > 0)
    return `${rewritesLeft} ${rewritesLeft === 1 ? 'rewrite' : 'rewrites'} left before it publishes unverified.`;
  const blocking = checkResults.filter((checkResult) => checkResult.mode === 'on' && checkResult.shouldBlockPublishing);
  const hasRepeat = blocking.some((checkResult) => checkResult.checkId === 'quiz-repeats');
  const hasBrokenCode = blocking.some((checkResult) => checkResult.checkId !== 'quiz-repeats');
  return [...(hasBrokenCode ? [BROKEN_CODE_NOTE] : []), ...(hasRepeat ? [REPEATED_QUESTION_NOTE] : [])].join('\n');
}

export function describeLeftOut(leftOut: string[]): string[] {
  if (leftOut.length === 0) return [];
  return ['', 'Left out of the stored module, because each one repeats another question:', numberProblems(leftOut)];
}

export function toCheckRunRow({ checkId, version, mode, pass, problems, fixNote }: CheckResult) {
  return {
    checkId,
    version,
    mode,
    pass,
    problems: problems.map(({ where, message }) => ({ where, message })),
    fixNote
  };
}
