import { query } from './_generated/server';
import { currentUser } from './auth';
import { readNextResetAt, readPlan, readSpendDecision } from './lib/billingPolicy';
import { readWeekSpentMicros, WEEKLY_ALLOWANCE_MICROS } from './lib/billingPolicy';
import { getWallet } from './wallet';

import type { SpendingSummary } from './lib/types';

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
      hasSubscription: wallet?.polarSubscriptionId !== undefined
    };
  }
});
