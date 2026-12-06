import { useState } from 'react';
import { useAction, useQuery } from 'convex/react';
import { anyApi } from 'convex/server';
import { platform } from '@farm.js/core/platform';
import { PRODUCTION_WEB_URL } from '../lib/deployment';

import type { BillingDestination, BillingLinkResult, SpendingView } from '../types';

const BILLING_UNAVAILABLE_MESSAGE = "Billing couldn't open. Try again in a minute.";

function readAccountURL(search: string): string {
  return `${platform() === 'desktop' ? PRODUCTION_WEB_URL : location.origin}/account${search}`;
}

export function useSpending(): SpendingView | null | undefined {
  return useQuery(anyApi.spending.mine, {}) as SpendingView | null | undefined;
}

export function useOpenBilling() {
  const startPayAsYouGo = useAction(anyApi.billing.startPayAsYouGo);
  const openBillingPortal = useAction(anyApi.billing.openBillingPortal);
  const [openingDestination, setOpeningDestination] = useState<BillingDestination | null>(null);
  const [error, setError] = useState<string | null>(null);

  const requestLink = (destination: BillingDestination): Promise<BillingLinkResult> =>
    destination === 'checkout'
      ? startPayAsYouGo({ returnUrl: readAccountURL('?card=added') })
      : openBillingPortal({ returnUrl: readAccountURL('') });

  const openBilling = async (destination: BillingDestination) => {
    setOpeningDestination(destination);
    setError(null);
    try {
      const link = await requestLink(destination);
      if ('url' in link) {
        location.href = link.url;
        return;
      }
      setError(link.error);
    } catch (caughtError) {
      console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
      setError(BILLING_UNAVAILABLE_MESSAGE);
    }
    setOpeningDestination(null);
  };

  return { openBilling, openingDestination, error };
}
