import { useState } from 'react';
import { useAction, useQuery } from 'convex/react';
import { anyApi } from 'convex/server';
import { platform } from '@farm.js/core/platform';
import { PRODUCTION_WEB_URL } from '../lib/deployment';

import type { BillingAction, BillingLinkResult, BillingOutcome } from '../types';
import type { PlanChangeResult, SpendingView } from '../types';

const BILLING_UNAVAILABLE_MESSAGE = "Billing couldn't open. Try again in a minute.";

function readReturnURL(): string {
  return platform() === 'desktop' ? `${PRODUCTION_WEB_URL}/account` : window.location.href;
}

export function useSpending(): SpendingView | null | undefined {
  return useQuery(anyApi.spending.mine, {}) as SpendingView | null | undefined;
}

export function usePlansAvailable(): boolean {
  return (useQuery(anyApi.billing.plansAvailable, {}) as boolean | undefined) ?? false;
}

export function useBillingAction() {
  const changePlan = useAction(anyApi.billing.changePlan);
  const openBillingPortal = useAction(anyApi.billing.openBillingPortal);
  const [pendingAction, setPendingAction] = useState<BillingAction | null>(null);
  const [outcome, setOutcome] = useState<BillingOutcome | null>(null);

  const requestBilling = (action: BillingAction): Promise<PlanChangeResult | BillingLinkResult> =>
    action === 'portal'
      ? openBillingPortal({ returnUrl: readReturnURL() })
      : changePlan({ plan: action, returnUrl: readReturnURL() });

  const runBillingAction = async (action: BillingAction) => {
    setPendingAction(action);
    setOutcome(null);
    try {
      const billingReply = await requestBilling(action);
      if ('url' in billingReply) return window.location.assign(billingReply.url);
      setOutcome(
        'message' in billingReply
          ? { kind: 'message', text: billingReply.message }
          : { kind: 'error', text: billingReply.error }
      );
    } catch (caughtError) {
      console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
      setOutcome({ kind: 'error', text: BILLING_UNAVAILABLE_MESSAGE });
    }
    setPendingAction(null);
  };

  return { runBillingAction, pendingAction, outcome };
}
