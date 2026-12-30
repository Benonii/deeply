import { internal } from '../_generated/api';
import { readSpendMessage } from '../lib/spendMessages';
import { readMeteredUsage } from '../lib/usagePrice';
import { rateLimiter } from '../rateLimits';

import type { ActionCtx } from '../_generated/server';
import type { RecordUsageInput, TurnAdmission } from '../lib/types';
import type { ModelUsageCall } from './types';

export async function readSpendProblem(actionContext: ActionCtx, userId: string): Promise<string | null> {
  return readSpendMessage(await actionContext.runQuery(internal.usage.checkSpend, { userId }));
}

export async function admitTurn(actionContext: ActionCtx, userId: string): Promise<TurnAdmission> {
  const spendProblem = await readSpendProblem(actionContext, userId);
  if (spendProblem) return { kind: 'spend', message: spendProblem };
  const mine = await rateLimiter.limit(actionContext, 'chatTurnPerUser', { key: userId });
  if (!mine.ok) return { kind: 'rate', retryAfterMs: mine.retryAfter };
  return { kind: 'admitted' };
}

export async function recordUsage(actionContext: ActionCtx, input: RecordUsageInput): Promise<void> {
  console.log(`usage ${JSON.stringify(input)}`);
  try {
    await actionContext.runMutation(internal.usage.record, input);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`usage record failed ${JSON.stringify({ ref: input.ref, kind: input.kind, message })}`);
  }
}

export async function recordModelUsage(actionContext: ActionCtx, call: ModelUsageCall): Promise<void> {
  const { reference, usage, ...owner } = call;
  await recordUsage(actionContext, { ...owner, ref: reference, usage: readMeteredUsage(usage) });
}
