import type { z } from 'zod';
import type { POLAR_API_URLS } from './polarCatalog';
import type { polarSubscriptionStatus } from './polarValidators';
import type { PaidPlan, Plan } from './types';

export type PolarServer = keyof typeof POLAR_API_URLS;

export type PolarSubscriptionStatus = z.infer<typeof polarSubscriptionStatus>;

export interface PolarRequest {
  method: 'GET' | 'POST' | 'PATCH';
  path: string;
  body?: unknown;
}

export type PolarResponse = { kind: 'accepted'; body: unknown } | { kind: 'failed'; status: number; message: string };

export type BillingLinkResult = { url: string } | { error: string };

export type PlanChangeResult = { url: string } | { message: string } | { error: string };

export type PlanProductIDs = Record<PaidPlan, string>;

export interface BillingWallet {
  plan: Plan;
  polarSubscriptionId: string | undefined;
}

export interface CheckoutInput {
  userId: string;
  email: string;
  productID: string;
  returnURL: string;
}

export type ProrationBehavior = 'invoice' | 'next_period';

export type PlanChange =
  | { kind: 'unchanged' }
  | { kind: 'no_subscription' }
  | { kind: 'checkout'; plan: PaidPlan }
  | { kind: 'cancel'; subscriptionID: string }
  | { kind: 'switch'; plan: PaidPlan; subscriptionID: string; proration: ProrationBehavior };

export interface PlanProduct {
  name: string;
  description: string;
  priceCents: number;
}
