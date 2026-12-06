import { v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { currentUser } from './auth';
import { DEFAULT_MONTHLY_CAP_MICROS, MAX_MONTHLY_CAP_MICROS, MIN_MONTHLY_CAP_MICROS } from './lib/billingPolicy';
import { readFreeStartLeftMicros, readPeriodSpentMicros, readSpendDecision } from './lib/billingPolicy';
import { ensureWallet, getWallet } from './wallet';

function clampMonthlyCap(capMicros: number): number {
  return Math.min(MAX_MONTHLY_CAP_MICROS, Math.max(MIN_MONTHLY_CAP_MICROS, Math.round(capMicros)));
}

export const mine = query({
  args: {},
  handler: async (context) => {
    const user = await currentUser(context);
    if (!user) return null;
    const wallet = await getWallet(context, user._id);
    const now = Date.now();
    return {
      freeStartLeftMicros: Math.max(0, readFreeStartLeftMicros(wallet)),
      periodSpentMicros: readPeriodSpentMicros(wallet, now),
      monthlyCapMicros: wallet?.monthlyCapMicros ?? DEFAULT_MONTHLY_CAP_MICROS,
      billingStatus: wallet?.billingStatus ?? 'free',
      decision: readSpendDecision(wallet, now)
    };
  }
});

export const setMonthlyCap = mutation({
  args: { capMicros: v.number() },
  handler: async (context, { capMicros }) => {
    const user = await currentUser(context);
    if (!user) return null;
    if (!Number.isFinite(capMicros)) throw new Error(`capMicros ${capMicros} is not a number`);
    const wallet = await ensureWallet(context, user._id);
    const monthlyCapMicros = clampMonthlyCap(capMicros);
    await context.db.patch(wallet._id, { monthlyCapMicros });
    return monthlyCapMicros;
  }
});
