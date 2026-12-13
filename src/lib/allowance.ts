import { PLAN_NAMES, PLAN_PRICE_CENTS, WEEKLY_ALLOWANCE_MICROS } from '../../convex/lib/billingPolicy';

import type { AllowanceUsedDecision, PlanOffer, SpendingView, WeeklyUsage } from '../types';

export { PLAN_NAMES };

export const FREE_PLAN_TEXT = 'free use every week';

export const PLAN_OFFERS: PlanOffer[] = (['plus', 'pro'] as const).map((plan) => ({
  plan,
  monthlyPriceCents: PLAN_PRICE_CENTS[plan],
  allowanceMultiple: WEEKLY_ALLOWANCE_MICROS[plan] / WEEKLY_ALLOWANCE_MICROS.free
}));

const NOTE_USED_TENTHS = 8;

const wholeDollarsFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0
});

function readMicrosLeft({ weeklyAllowanceMicros, weekSpentMicros }: WeeklyUsage): number {
  return Math.max(0, weeklyAllowanceMicros - weekSpentMicros);
}

export function readPercentLeft(usage: WeeklyUsage): number {
  if (usage.weeklyAllowanceMicros <= 0) return 0;
  return Math.min(100, Math.floor((readMicrosLeft(usage) * 100) / usage.weeklyAllowanceMicros));
}

export function isNearAllowanceEnd(spending: SpendingView): boolean {
  if (spending.decision.kind !== 'allowed') return false;
  return spending.weekSpentMicros * 10 >= spending.weeklyAllowanceMicros * NOTE_USED_TENTHS;
}

export function formatResetWeekday(resetsAt: number, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone }).format(resetsAt);
}

export function formatAllowanceNote(spending: SpendingView, timeZone?: string): string {
  const weekday = formatResetWeekday(spending.resetsAt, timeZone);
  return `${readPercentLeft(spending)}% of this week's allowance left. Resets ${weekday}.`;
}

export function formatAllowanceUsedMessage({ plan, resetsAt }: AllowanceUsedDecision, timeZone?: string): string {
  const allowanceName = plan === 'free' ? 'free' : PLAN_NAMES[plan];
  return `You've used this week's ${allowanceName} allowance. It resets ${formatResetWeekday(resetsAt, timeZone)}.`;
}

export function formatMonthlyPrice(cents: number): string {
  return `${wholeDollarsFormat.format(cents / 100)}/month`;
}
