import { v } from 'convex/values';
import { components, internal } from './_generated/api';
import { action, internalMutation, internalQuery, query, type ActionCtx } from './_generated/server';
import { currentUser } from './auth';
import { PLAN_NAMES, readPlan } from './lib/billingPolicy';
import { requestPolar } from './lib/polarApi';
import { readPlanChange, readPlanProductIDs } from './lib/polarPlans';
import { polarCheckout, polarCustomerSession } from './lib/polarValidators';
import { plan } from './lib/validators';
import { rateLimiter } from './rateLimits';
import { ensureWallet, getWallet } from './wallet';

import type { BillingLinkResult, BillingWallet, CheckoutInput } from './lib/polarTypes';
import type { PlanChange, PlanChangeResult, PlanProductIDs } from './lib/polarTypes';
import type { PolarRequest } from './lib/polarTypes';
import type { PlanOverrideResult } from './lib/types';

const UNAVAILABLE_MESSAGE = 'Billing is unavailable right now. Try again shortly.';

const TOO_MANY_ATTEMPTS_MESSAGE = 'Too many billing attempts. Try again in a few minutes.';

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

function logPolarFailure(request: PolarRequest, reason: string): void {
  console.error('Polar billing request failed', { method: request.method, path: request.path, reason });
}

async function requestBillingURL(
  request: PolarRequest,
  readURL: (body: unknown) => string | undefined
): Promise<BillingLinkResult> {
  const response = await requestPolar(request);
  const url = response.kind === 'accepted' ? readURL(response.body) : undefined;
  if (url) return { url };
  logPolarFailure(request, response.kind === 'failed' ? response.message : 'response had no url');
  return { error: UNAVAILABLE_MESSAGE };
}

async function updateSubscription(subscriptionID: string, body: unknown): Promise<boolean> {
  const request: PolarRequest = { method: 'PATCH', path: `/v1/subscriptions/${subscriptionID}`, body };
  const response = await requestPolar(request);
  if (response.kind === 'accepted') return true;
  logPolarFailure(request, response.message);
  return false;
}

function startCheckout({ userId, email, productID, returnURL }: CheckoutInput): Promise<BillingLinkResult> {
  return requestBillingURL(
    {
      method: 'POST',
      path: '/v1/checkouts/',
      body: {
        products: [productID],
        external_customer_id: userId,
        customer_email: email,
        success_url: readSafeReturnURL(returnURL),
        metadata: { userId }
      }
    },
    (body) => polarCheckout.safeParse(body).data?.url
  );
}

async function cancelSubscription(subscriptionID: string): Promise<PlanChangeResult> {
  if (!(await updateSubscription(subscriptionID, { cancel_at_period_end: true })))
    return { error: UNAVAILABLE_MESSAGE };
  return { message: 'Your plan ends at the end of this billing month.' };
}

async function switchSubscription(
  context: ActionCtx,
  userId: string,
  change: Extract<PlanChange, { kind: 'switch' }>,
  productIDs: PlanProductIDs
): Promise<PlanChangeResult> {
  const body = { product_id: productIDs[change.plan], proration_behavior: change.proration };
  if (!(await updateSubscription(change.subscriptionID, body))) return { error: UNAVAILABLE_MESSAGE };
  const planName = PLAN_NAMES[change.plan];
  if (change.proration === 'next_period')
    return { message: `You'll move to ${planName} at the end of this billing month.` };
  await context.runMutation(internal.polarWebhooks.applySubscriptionPlan, {
    userId,
    subscriptionId: change.subscriptionID,
    plan: change.plan
  });
  return { message: `You're on ${planName} now.` };
}

export const readBillingWallet = internalQuery({
  args: { userId: v.string() },
  handler: async (context, { userId }): Promise<BillingWallet> => {
    const wallet = await getWallet(context, userId);
    return { plan: readPlan(wallet), polarSubscriptionId: wallet?.polarSubscriptionId };
  }
});

export const plansAvailable = query({
  args: {},
  handler: async () => readPlanProductIDs() !== null
});

export const changePlan = action({
  args: { plan, returnUrl: v.string() },
  handler: async (context, { plan: target, returnUrl }): Promise<PlanChangeResult> => {
    const signedIn = await readSignedInUser(context);
    if (!signedIn) return { error: 'Sign in to change your plan.' };
    if (signedIn.isLimited) return { error: TOO_MANY_ATTEMPTS_MESSAGE };
    const productIDs = readPlanProductIDs();
    if (!productIDs) return { error: 'Plans are not available yet.' };
    const { user } = signedIn;
    const wallet = await context.runQuery(internal.billing.readBillingWallet, { userId: user._id });
    const change = readPlanChange(wallet, target);
    switch (change.kind) {
      case 'unchanged':
        return { error: "You're already on this plan." };
      case 'no_subscription':
        return { error: 'There is no subscription to cancel.' };
      case 'checkout':
        return await startCheckout({
          userId: user._id,
          email: user.email,
          productID: productIDs[change.plan],
          returnURL: returnUrl
        });
      case 'cancel':
        return await cancelSubscription(change.subscriptionID);
      case 'switch':
        return await switchSubscription(context, user._id, change, productIDs);
    }
  }
});

export const openBillingPortal = action({
  args: { returnUrl: v.string() },
  handler: async (context, { returnUrl }): Promise<BillingLinkResult> => {
    const signedIn = await readSignedInUser(context);
    if (!signedIn) return { error: 'Sign in to see billing.' };
    if (signedIn.isLimited) return { error: TOO_MANY_ATTEMPTS_MESSAGE };
    const { user } = signedIn;
    const wallet = await context.runQuery(internal.billing.readBillingWallet, { userId: user._id });
    if (!wallet.polarSubscriptionId) return { error: 'Subscribe to a plan first to see billing.' };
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

export const setPlanByEmail = internalMutation({
  args: { email: v.string(), plan },
  handler: async (context, { email, plan: target }): Promise<PlanOverrideResult> => {
    const user = await context.runQuery(components.betterAuth.adapter.findOne, {
      model: 'user',
      where: [{ field: 'email', value: email.trim().toLowerCase() }]
    });
    if (!user) return { kind: 'missing' };
    const wallet = await ensureWallet(context, String(user._id));
    await context.db.patch(wallet._id, { plan: target });
    return { kind: 'set', plan: target };
  }
});
