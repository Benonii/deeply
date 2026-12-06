import { v } from 'convex/values';
import { internal } from './_generated/api';
import { httpAction, internalMutation } from './_generated/server';
import { readBillingStatusForSubscription, readVerifiedPolarWebhook } from './lib/polarWebhook';
import { polarSubscriptionPayload, polarWebhookEnvelope } from './lib/polarValidators';
import { billingStatus } from './lib/validators';
import { ensureWallet } from './wallet';

function respondAccepted(): Response {
  return new Response('Accepted', { status: 202 });
}

function readJSON(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

export const applySubscriptionStatus = internalMutation({
  args: { userId: v.string(), subscriptionId: v.string(), status: billingStatus },
  handler: async (context, { userId, subscriptionId, status }) => {
    const wallet = await ensureWallet(context, userId);
    const isOtherSubscription =
      wallet.polarSubscriptionId !== undefined && wallet.polarSubscriptionId !== subscriptionId;
    if (isOtherSubscription && status !== 'active') return { applied: false };
    await context.db.patch(wallet._id, { billingStatus: status, polarSubscriptionId: subscriptionId });
    return { applied: true };
  }
});

export const handlePolarWebhook = httpAction(async (context, request) => {
  const body = await readVerifiedPolarWebhook(request, process.env.POLAR_WEBHOOK_SECRET ?? '', Date.now());
  if (body === null) {
    console.error('Polar webhook rejected: signature did not match POLAR_WEBHOOK_SECRET');
    return new Response('Forbidden', { status: 403 });
  }
  const event = readJSON(body);
  const envelope = polarWebhookEnvelope.safeParse(event);
  if (!envelope.success || !envelope.data.type.startsWith('subscription.')) return respondAccepted();
  const payload = polarSubscriptionPayload.safeParse(event);
  if (!payload.success) {
    console.error('Polar subscription webhook had an unexpected shape', payload.error.message);
    return new Response('Unexpected subscription payload', { status: 400 });
  }
  const subscription = payload.data.data;
  if (subscription.product_id !== process.env.POLAR_PAYG_PRODUCT_ID) return respondAccepted();
  const userId = subscription.customer.external_id;
  const status = readBillingStatusForSubscription(subscription.status);
  if (!userId) console.error('Polar subscription has no external customer id', subscription.id);
  if (!userId || !status) return respondAccepted();
  const statusChange = await context.runMutation(internal.polarWebhooks.applySubscriptionStatus, {
    userId,
    subscriptionId: subscription.id,
    status
  });
  console.log('Polar subscription webhook', {
    type: payload.data.type,
    subscriptionId: subscription.id,
    status,
    ...statusChange
  });
  return respondAccepted();
});
