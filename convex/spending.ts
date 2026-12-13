import { query } from './_generated/server';
import { currentUser } from './auth';
import { readNextResetAt, readWeekStartAt, readPlan, readSpendDecision } from './lib/billingPolicy';
import { readWeekSpentMicros, WEEKLY_ALLOWANCE_MICROS } from './lib/billingPolicy';
import { getWallet } from './wallet';

import type { QueryCtx } from './_generated/server';
import type { SpendingSummary } from './lib/types';

async function countClaudeCoursesSince(context: QueryCtx, ownerId: string, since: number): Promise<number> {
  const requests = await context.db
    .query('courseRequests')
    .withIndex('by_owner', (indexRange) => indexRange.eq('ownerId', ownerId))
    .filter((request) => request.gte(request.field('_creationTime'), since))
    .collect();
  return requests.filter((request) => request.status === 'published' && !request.isServerBuilt).length;
}

export const mine = query({
  args: {},
  handler: async (context): Promise<SpendingSummary | null> => {
    const user = await currentUser(context);
    if (!user) return null;
    const wallet = await getWallet(context, user._id);
    const now = Date.now();
    const plan = readPlan(wallet);
    return {
      plan,
      weeklyAllowanceMicros: WEEKLY_ALLOWANCE_MICROS[plan],
      weekSpentMicros: readWeekSpentMicros(wallet, now),
      resetsAt: readNextResetAt(now),
      decision: readSpendDecision(wallet, now),
      hasSubscription: wallet?.polarSubscriptionId !== undefined,
      claudeCoursesThisWeek: await countClaudeCoursesSince(context, user._id, readWeekStartAt(now))
    };
  }
});
