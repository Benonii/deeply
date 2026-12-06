import { FREE_START_MICROS, MONTHLY_MINIMUM_MICROS, SERVER_COURSE_BUILD_MICROS } from '../../convex/lib/billingPolicy';

import type { SpendDecision } from '../../convex/lib/types';
import type { SpendBlock, SpendingView } from '../types';

const MICROS_PER_CENT = 10_000;

const MICROS_PER_DOLLAR = 1_000_000;

const CAP_WARNING_SHARE = 0.8;

const centsFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

const wholeDollarsFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0
});

export function formatDollars(micros: number): string {
  return centsFormat.format(Math.floor(micros / MICROS_PER_CENT) / 100);
}

export function formatDollarsLeft(micros: number): string {
  return centsFormat.format(Math.floor(Math.max(0, micros) / MICROS_PER_CENT) / 100);
}

export function formatPrice(micros: number): string {
  if (micros % MICROS_PER_DOLLAR !== 0) return formatDollars(micros);
  return wholeDollarsFormat.format(micros / MICROS_PER_DOLLAR);
}

export function toDollars(micros: number): number {
  return micros / MICROS_PER_DOLLAR;
}

export function toMicros(dollars: number): number {
  return Math.round(dollars * MICROS_PER_DOLLAR);
}

export function readSpendBlock(decision: SpendDecision | undefined): SpendBlock | null {
  if (!decision || decision.kind === 'allowed') return null;
  return decision;
}

export function isNearMonthlyCap(spending: SpendingView): boolean {
  if (spending.decision.kind !== 'allowed' || spending.decision.payer !== 'card') return false;
  return spending.periodSpentMicros >= spending.monthlyCapMicros * CAP_WARNING_SHARE;
}

export function hasCardOnFile(spending: SpendingView): boolean {
  return spending.billingStatus === 'active' || spending.billingStatus === 'past_due';
}

export const FREE_START_TEXT = `${formatPrice(FREE_START_MICROS)} of free use`;

export const SERVER_COURSE_PRICE_TEXT = formatPrice(SERVER_COURSE_BUILD_MICROS);

export const MONTHLY_MINIMUM_TEXT = formatPrice(MONTHLY_MINIMUM_MICROS);
