import type { SpendDecision, SpendWallet, UsageCharge, UsagePortion } from './types';

export const FREE_START_MICROS = 1_000_000;

export const DEFAULT_MONTHLY_CAP_MICROS = 10_000_000;

export const MIN_MONTHLY_CAP_MICROS = 2_000_000;

export const MAX_MONTHLY_CAP_MICROS = 100_000_000;

export const MONTHLY_MINIMUM_MICROS = 3_000_000;

export const SERVER_COURSE_BUILD_MICROS = 500_000;

export function readMonthStartAt(now: number): number {
  const date = new Date(now);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
}

export function readFreeStartLeftMicros(wallet: SpendWallet | null): number {
  return wallet?.freeStartLeftMicros ?? FREE_START_MICROS;
}

export function readPeriodSpentMicros(wallet: SpendWallet | null, now: number): number {
  if (wallet?.periodStartAt !== readMonthStartAt(now)) return 0;
  return wallet.periodSpentMicros ?? 0;
}

export function readSpendDecision(wallet: SpendWallet | null, now: number): SpendDecision {
  if (readFreeStartLeftMicros(wallet) > 0) return { kind: 'allowed', payer: 'free' };
  const status = wallet?.billingStatus;
  if (status === 'past_due') return { kind: 'past_due' };
  if (status !== 'active') return { kind: 'needs_card' };
  const capMicros = wallet?.monthlyCapMicros ?? DEFAULT_MONTHLY_CAP_MICROS;
  if (readPeriodSpentMicros(wallet, now) >= capMicros) return { kind: 'cap_reached', capMicros };
  return { kind: 'allowed', payer: 'card' };
}

export function splitChargeByPayer(charge: UsageCharge, freeStartLeftMicros: number): UsagePortion[] {
  const freeMicros = Math.min(charge.retailMicros, Math.max(0, freeStartLeftMicros));
  const cardMicros = charge.retailMicros - freeMicros;
  if (cardMicros === 0) return [{ ...charge, payer: 'free' }];
  if (freeMicros === 0) return [{ ...charge, payer: 'card' }];
  const freeModelCostMicros = Math.round((charge.modelCostMicros * freeMicros) / charge.retailMicros);
  return [
    { retailMicros: freeMicros, modelCostMicros: freeModelCostMicros, payer: 'free' },
    { retailMicros: cardMicros, modelCostMicros: charge.modelCostMicros - freeModelCostMicros, payer: 'card' }
  ];
}

export const OLD_CREDIT_MICROS = 15_000;

export function readFreeStartFromCredits(credits: number): number {
  return Math.max(FREE_START_MICROS, Math.max(0, Math.floor(credits)) * OLD_CREDIT_MICROS);
}
