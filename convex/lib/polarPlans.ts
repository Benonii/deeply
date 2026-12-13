import { WEEKLY_ALLOWANCE_MICROS } from './billingPolicy';

import type { BillingWallet, PlanChange, PlanProductIDs } from './polarTypes';
import type { PaidPlan, Plan } from './types';

export function readPlanProductIDs(): PlanProductIDs | null {
  const plus = process.env.POLAR_PLUS_PRODUCT_ID;
  const pro = process.env.POLAR_PRO_PRODUCT_ID;
  return plus && pro ? { plus, pro } : null;
}

export function readPlanForProduct(productID: string, productIDs: PlanProductIDs | null): PaidPlan | null {
  if (productID === productIDs?.plus) return 'plus';
  if (productID === productIDs?.pro) return 'pro';
  return null;
}

export function readPlanChange(wallet: BillingWallet, target: Plan): PlanChange {
  if (wallet.plan === target) return { kind: 'unchanged' };
  const subscriptionID = wallet.plan === 'free' ? undefined : wallet.polarSubscriptionId;
  if (!subscriptionID) return target === 'free' ? { kind: 'no_subscription' } : { kind: 'checkout', plan: target };
  if (target === 'free') return { kind: 'cancel', subscriptionID };
  const isUpgrade = WEEKLY_ALLOWANCE_MICROS[target] > WEEKLY_ALLOWANCE_MICROS[wallet.plan];
  return { kind: 'switch', plan: target, subscriptionID, proration: isUpgrade ? 'invoice' : 'next_period' };
}
