import type { PaidPlan, Plan, SpendDecision, SpendWallet, WeekSpend } from './types';

export const WEEKLY_ALLOWANCE_MICROS: Record<Plan, number> = { free: 750_000, plus: 3_000_000, pro: 9_000_000 };

export const PLAN_PRICE_CENTS: Record<PaidPlan, number> = { plus: 800, pro: 2000 };

export const PLAN_NAMES: Record<Plan, string> = { free: 'Free', plus: 'Plus', pro: 'Pro' };

export const SERVER_COURSE_BUILD_MICROS = 500_000;

const DAY_MS = 24 * 60 * 60 * 1000;

const WEEK_MS = 7 * DAY_MS;

export function readDayStartAt(now: number): number {
  return now - (now % DAY_MS);
}

export function readWeekStartAt(now: number): number {
  const daysSinceMonday = (new Date(now).getUTCDay() + 6) % 7;
  return readDayStartAt(now) - daysSinceMonday * DAY_MS;
}

export function readNextResetAt(now: number): number {
  return readWeekStartAt(now) + WEEK_MS;
}

export function readPlan(wallet: SpendWallet | null): Plan {
  return wallet?.plan ?? 'free';
}

export function readWeekSpentMicros(wallet: SpendWallet | null, now: number): number {
  if (wallet?.weekStartAt !== readWeekStartAt(now)) return 0;
  return wallet.weekSpentMicros ?? 0;
}

export function readSpendDecision(wallet: SpendWallet | null, now: number): SpendDecision {
  const plan = readPlan(wallet);
  if (readWeekSpentMicros(wallet, now) < WEEKLY_ALLOWANCE_MICROS[plan]) return { kind: 'allowed' };
  return { kind: 'allowance_used', plan, resetsAt: readNextResetAt(now) };
}

export function addWeekSpend(wallet: SpendWallet | null, retailMicros: number, now: number): WeekSpend {
  return { weekStartAt: readWeekStartAt(now), weekSpentMicros: readWeekSpentMicros(wallet, now) + retailMicros };
}
