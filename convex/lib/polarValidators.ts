import { z } from 'zod';

export const polarSubscriptionStatus = z.enum([
  'incomplete',
  'incomplete_expired',
  'trialing',
  'active',
  'past_due',
  'canceled',
  'unpaid',
  'paused',
  'trial_ended'
]);

export const polarWebhookEnvelope = z.object({ type: z.string() });

export const polarSubscriptionPayload = z.object({
  type: z.string(),
  data: z.object({
    id: z.string(),
    status: polarSubscriptionStatus,
    product_id: z.string(),
    customer: z.object({ external_id: z.string().nullable() })
  })
});

export const polarCheckout = z.object({ url: z.string() });

export const polarCustomerSession = z.object({ customer_portal_url: z.string() });

export const polarList = z.object({ items: z.array(z.unknown()) });

export const polarPrice = z.object({
  amount_type: z.string(),
  is_archived: z.boolean(),
  price_amount: z.number().optional()
});

export const polarProduct = z.object({
  id: z.string(),
  name: z.string(),
  is_archived: z.boolean(),
  is_recurring: z.boolean(),
  recurring_interval: z.string().nullable(),
  metadata: z.record(z.string(), z.unknown()),
  prices: z.array(polarPrice)
});

export const polarWebhookEndpoint = z.object({ id: z.string(), url: z.string(), events: z.array(z.string()) });
