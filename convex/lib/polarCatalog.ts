import { MONTHLY_MINIMUM_MICROS } from './billingPolicy';

const MICROS_PER_DOLLAR = 1_000_000;

const MICROS_PER_CENT = 10_000;

export const POLAR_API_VERSION = '2026-10';

export const POLAR_API_URLS = {
  sandbox: 'https://sandbox-api.polar.sh',
  production: 'https://api.polar.sh'
} as const;

export const USAGE_EVENT_NAME = 'deeply_usage';

export const USAGE_EVENT_AMOUNT_KEY = 'retail_micros';

export const USAGE_METER_NAME = 'Deeply usage';

export const PAY_AS_YOU_GO_PRODUCT_NAME = 'Deeply pay as you go';

export const PAY_AS_YOU_GO_DESCRIPTION = `Pay for what you use each month. $${MONTHLY_MINIMUM_MICROS / MICROS_PER_DOLLAR} minimum, which includes the first $${MONTHLY_MINIMUM_MICROS / MICROS_PER_DOLLAR} of usage.`;

export const INCLUDED_USAGE_DESCRIPTION = `$${MONTHLY_MINIMUM_MICROS / MICROS_PER_DOLLAR} of usage included each month`;

export const INCLUDED_USAGE_MICROS = MONTHLY_MINIMUM_MICROS;

export const MONTHLY_BASE_PRICE_CENTS = MONTHLY_MINIMUM_MICROS / MICROS_PER_CENT;

export const CENTS_PER_USAGE_MICRO = String(1 / MICROS_PER_CENT);

export const SUBSCRIPTION_WEBHOOK_EVENTS = [
  'subscription.created',
  'subscription.updated',
  'subscription.active',
  'subscription.canceled',
  'subscription.uncanceled',
  'subscription.past_due',
  'subscription.revoked'
] as const;
