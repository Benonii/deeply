import { PLAN_NAMES, PLAN_PRICE_CENTS, WEEKLY_ALLOWANCE_MICROS } from './billingPolicy';

import type { PlanProduct } from './polarTypes';
import type { PaidPlan } from './types';

const MICROS_PER_DOLLAR = 1_000_000;

export const POLAR_API_VERSION = '2026-10';

export const POLAR_API_URLS = {
  sandbox: 'https://sandbox-api.polar.sh',
  production: 'https://api.polar.sh'
} as const;

export const PAY_AS_YOU_GO_PRODUCT_NAME = 'Deeply pay as you go';

function describePlan(plan: PaidPlan): string {
  const weeklyDollars = WEEKLY_ALLOWANCE_MICROS[plan] / MICROS_PER_DOLLAR;
  const multiple = WEEKLY_ALLOWANCE_MICROS[plan] / WEEKLY_ALLOWANCE_MICROS.free;
  return `$${weeklyDollars} of Deeply use every week, ${multiple}x the free plan. Resets Monday 00:00 UTC.`;
}

function buildPlanProduct(plan: PaidPlan): PlanProduct {
  return { name: `Deeply ${PLAN_NAMES[plan]}`, description: describePlan(plan), priceCents: PLAN_PRICE_CENTS[plan] };
}

export const PLAN_PRODUCTS: Record<PaidPlan, PlanProduct> = {
  plus: buildPlanProduct('plus'),
  pro: buildPlanProduct('pro')
};

export const SUBSCRIPTION_WEBHOOK_EVENTS = [
  'subscription.created',
  'subscription.updated',
  'subscription.active',
  'subscription.canceled',
  'subscription.uncanceled',
  'subscription.past_due',
  'subscription.revoked'
] as const;
