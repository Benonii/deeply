import { buildCheckPrompt } from './prompt';
import { parseReply } from './reply';

import type { CheckInput } from '../convex/checks/types';
import type { CaseResult, EvalTarget, Judge, JudgedCase, JudgeReply, PreparedCase } from './types';

const describeError = (error: unknown) => (error instanceof Error ? error.message : String(error));

async function judgeWithSubmission(
  target: EvalTarget,
  input: CheckInput,
  judge: Judge,
  caseID: string
): Promise<JudgedCase> {
  const reply = await judge.ask(buildCheckPrompt(target, input), caseID);
  const parsed = parseReply(reply.text);
  if (!parsed.ok) return { ok: false, error: parsed.error, reply };
  return { ok: true, input: { ...input, submission: parsed.submission }, reply };
}

async function judgeSafely(
  target: EvalTarget,
  { calibrationCase, input }: PreparedCase,
  judge: Judge
): Promise<JudgedCase> {
  try {
    if (target.judgeCase !== undefined) return await target.judgeCase(input, judge, calibrationCase.id);
    return await judgeWithSubmission(target, input, judge, calibrationCase.id);
  } catch (error) {
    return { ok: false, error: `the judge failed: ${describeError(error)}` };
  }
}

const describeReply = (reply: JudgeReply | undefined) => ({
  reply: reply?.text ?? '',
  costUSD: reply?.costUSD,
  inputTokens: reply?.inputTokens,
  outputTokens: reply?.outputTokens
});

export async function evaluateCase(target: EvalTarget, prepared: PreparedCase, judge: Judge): Promise<CaseResult> {
  const { calibrationCase } = prepared;
  const base = {
    id: calibrationCase.id,
    kind: calibrationCase.kind,
    expected: calibrationCase.expected,
    reason: calibrationCase.reason
  };
  const judged = await judgeSafely(target, prepared, judge);
  const reply = describeReply(judged.reply);
  if (!judged.ok) return { ...base, ...reply, got: 'error', problems: [], error: judged.error };
  const outcome = await target.check.run(judged.input);
  const problems = outcome.problems.map((problem) => `${problem.where}: ${problem.message}`);
  return { ...base, ...reply, got: outcome.pass && problems.length === 0 ? 'pass' : 'fail', problems };
}
