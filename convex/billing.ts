import { v } from 'convex/values';
import { internal } from './_generated/api';
import { action, internalQuery, type ActionCtx } from './_generated/server';
import { currentUser } from './auth';
import { requestPolar } from './lib/polarApi';
import { polarCheckout, polarCustomerSession } from './lib/polarValidators';
import { rateLimiter } from './rateLimits';
import { getWallet } from './wallet';

import type { BillingLinkResult, PolarRequest } from './lib/polarTypes';
import type { BillingStatus } from './lib/types';

const UNAVAILABLE_MESSAGE = 'Billing is unavailable right now. Try again shortly.';

function readOrigin(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}

function readSafeReturnURL(returnUrl: string): string {
  const site = process.env.SITE_URL ?? readOrigin(returnUrl);
  return site && returnUrl.startsWith(site) ? returnUrl : `${site}/account`;
}

async function readSignedInUser(context: ActionCtx) {
  const user = await currentUser(context);
  if (!user) return null;
  const limit = await rateLimiter.limit(context, 'checkout', { key: user._id });
  return { user, isLimited: !limit.ok };
}

async function requestBillingURL(
  request: PolarRequest,
  readURL: (body: unknown) => string | undefined
): Promise<BillingLinkResult> {
  const response = await requestPolar(request);
  const url = response.kind === 'accepted' ? readURL(response.body) : undefined;
  if (url) return { url };
  const reason = response.kind === 'failed' ? response.message : 'response had no url';
  console.error('Polar billing request failed', { path: request.path, reason });
  return { error: UNAVAILABLE_MESSAGE };
}

export const readBillingStatus = internalQuery({
  args: { userId: v.string() },
  handler: async (context, { userId }): Promise<BillingStatus> => {
    const wallet = await getWallet(context, userId);
    return wallet?.billingStatus ?? 'free';
  }
});

export const startPayAsYouGo = action({
  args: { returnUrl: v.string() },
  handler: async (context, { returnUrl }): Promise<BillingLinkResult> => {
    const signedIn = await readSignedInUser(context);
    if (!signedIn) return { error: 'Sign in to add a card.' };
    if (signedIn.isLimited) return { error: 'Too many billing attempts. Try again in a few minutes.' };
    const productID = process.env.POLAR_PAYG_PRODUCT_ID;
    if (!productID) return { error: 'Billing is not set up yet.' };
    const { user } = signedIn;
    const status = await context.runQuery(internal.billing.readBillingStatus, { userId: user._id });
    if (status === 'active') return { error: 'Your card is already on file.' };
    return await requestBillingURL(
      {
        method: 'POST',
        path: '/v1/checkouts/',
        body: {
          products: [productID],
          external_customer_id: user._id,
          customer_email: user.email,
          success_url: readSafeReturnURL(returnUrl),
          metadata: { userId: user._id }
        }
      },
      (body) => polarCheckout.safeParse(body).data?.url
    );
  }
});

export const openBillingPortal = action({
  args: { returnUrl: v.string() },
  handler: async (context, { returnUrl }): Promise<BillingLinkResult> => {
    const signedIn = await readSignedInUser(context);
    if (!signedIn) return { error: 'Sign in to see billing.' };
    if (signedIn.isLimited) return { error: 'Too many billing attempts. Try again in a few minutes.' };
    const { user } = signedIn;
    const status = await context.runQuery(internal.billing.readBillingStatus, { userId: user._id });
    if (status === 'free') return { error: 'Add a card first to see billing.' };
    return await requestBillingURL(
      {
        method: 'POST',
        path: '/v1/customer-sessions/',
        body: { external_customer_id: user._id, return_url: readSafeReturnURL(returnUrl) }
      },
      (body) => polarCustomerSession.safeParse(body).data?.customer_portal_url
    );
  }
});
