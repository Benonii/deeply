import { isDeepStrictEqual } from 'node:util';

import {
  CENTS_PER_USAGE_MICRO,
  INCLUDED_USAGE_DESCRIPTION,
  INCLUDED_USAGE_MICROS
} from '../convex/lib/polarCatalog.ts';
import {
  MONTHLY_BASE_PRICE_CENTS,
  PAY_AS_YOU_GO_DESCRIPTION,
  PAY_AS_YOU_GO_PRODUCT_NAME
} from '../convex/lib/polarCatalog.ts';
import { POLAR_API_VERSION, SUBSCRIPTION_WEBHOOK_EVENTS } from '../convex/lib/polarCatalog.ts';
import { USAGE_EVENT_AMOUNT_KEY, USAGE_EVENT_NAME, USAGE_METER_NAME } from '../convex/lib/polarCatalog.ts';
import { polarBenefit, polarList, polarMeter } from '../convex/lib/polarValidators.ts';
import { polarProduct, polarWebhookEndpoint } from '../convex/lib/polarValidators.ts';

import type { z } from 'zod';
import type { PolarSetupClient } from './types.ts';

type PolarProduct = z.infer<typeof polarProduct>;

const meterDefinition = {
  filter: { conjunction: 'and', clauses: [{ property: 'name', operator: 'eq', value: USAGE_EVENT_NAME }] },
  aggregation: { func: 'sum', property: USAGE_EVENT_AMOUNT_KEY }
};

async function listItems<Schema extends z.ZodType>(client: PolarSetupClient, path: string, schema: Schema) {
  const page = polarList.parse(await client.read(path));
  return page.items.map((listedItem) => schema.parse(listedItem));
}

export async function ensureMeter(client: PolarSetupClient): Promise<string> {
  const meters = await listItems(
    client,
    `/v1/meters/?query=${encodeURIComponent(USAGE_METER_NAME)}&limit=100`,
    polarMeter
  );
  const existing = meters.find((meter) => meter.name === USAGE_METER_NAME);
  if (!existing) {
    const created = await client.write(
      { method: 'POST', path: '/v1/meters/', body: { name: USAGE_METER_NAME, unit: 'scalar', ...meterDefinition } },
      '<new meter id>'
    );
    return polarMeter.pick({ id: true }).parse(created).id;
  }
  const matches = isDeepStrictEqual({ filter: existing.filter, aggregation: existing.aggregation }, meterDefinition);
  if (!matches) throw new Error(`Meter ${existing.id} exists with another filter or aggregation`);
  console.log(`Meter "${USAGE_METER_NAME}" exists: ${existing.id}`);
  return existing.id;
}

export async function ensureBenefit(client: PolarSetupClient, meterID: string): Promise<string> {
  const query = encodeURIComponent(INCLUDED_USAGE_DESCRIPTION);
  const benefits = await listItems(client, `/v1/benefits/?type=meter_credit&query=${query}&limit=100`, polarBenefit);
  const properties = { meter_id: meterID, units: INCLUDED_USAGE_MICROS, rollover: false };
  const existing = benefits.find((benefit) => benefit.description === INCLUDED_USAGE_DESCRIPTION);
  if (existing && !isDeepStrictEqual(existing.properties, properties))
    throw new Error(`Benefit ${existing.id} exists with other properties: ${JSON.stringify(existing.properties)}`);
  if (existing) {
    console.log(`Benefit "${INCLUDED_USAGE_DESCRIPTION}" exists: ${existing.id}`);
    return existing.id;
  }
  const created = await client.write(
    {
      method: 'POST',
      path: '/v1/benefits/',
      body: { type: 'meter_credit', description: INCLUDED_USAGE_DESCRIPTION, properties }
    },
    '<new benefit id>'
  );
  return polarBenefit.pick({ id: true }).parse(created).id;
}

function hasExpectedPrices(product: PolarProduct, meterID: string): boolean {
  const prices = product.prices.filter((price) => !price.is_archived);
  const hasBase = prices.some(
    (price) => price.amount_type === 'fixed' && price.price_amount === MONTHLY_BASE_PRICE_CENTS
  );
  const hasMetered = prices.some(
    (price) =>
      price.amount_type === 'metered_unit' &&
      price.meter_id === meterID &&
      Number(price.unit_amount) === Number(CENTS_PER_USAGE_MICRO)
  );
  return prices.length === 2 && hasBase && hasMetered && product.recurring_interval === 'month';
}

async function createProduct(client: PolarSetupClient, meterID: string) {
  const prices = [
    { amount_type: 'fixed', price_amount: MONTHLY_BASE_PRICE_CENTS },
    { amount_type: 'metered_unit', meter_id: meterID, unit_amount: CENTS_PER_USAGE_MICRO }
  ];
  const body = {
    name: PAY_AS_YOU_GO_PRODUCT_NAME,
    description: PAY_AS_YOU_GO_DESCRIPTION,
    recurring_interval: 'month',
    prices
  };
  return {
    id: polarProduct
      .pick({ id: true })
      .parse(await client.write({ method: 'POST', path: '/v1/products/', body }, '<new product id>')).id,
    benefits: []
  };
}

export async function ensureProduct(client: PolarSetupClient, meterID: string, benefitID: string): Promise<string> {
  const query = encodeURIComponent(PAY_AS_YOU_GO_PRODUCT_NAME);
  const path = `/v1/products/?query=${query}&is_archived=false&is_recurring=true&limit=100`;
  const existing = (await listItems(client, path, polarProduct)).find(
    (product) => product.name === PAY_AS_YOU_GO_PRODUCT_NAME
  );
  if (existing && !hasExpectedPrices(existing, meterID))
    throw new Error(`Product ${existing.id} exists with other prices: ${JSON.stringify(existing.prices)}`);
  if (existing) console.log(`Product "${PAY_AS_YOU_GO_PRODUCT_NAME}" exists: ${existing.id}`);
  const product = existing ?? (await createProduct(client, meterID));
  const benefitIDs = product.benefits.map((benefit) => benefit.id);
  if (benefitIDs.includes(benefitID)) return product.id;
  await client.write(
    { method: 'POST', path: `/v1/products/${product.id}/benefits`, body: { benefits: [...benefitIDs, benefitID] } },
    product.id
  );
  return product.id;
}

export async function pointWebhook(client: PolarSetupClient, webhookURL: string): Promise<void> {
  const endpoints = await listItems(client, '/v1/webhooks/endpoints?limit=100', polarWebhookEndpoint);
  const target =
    endpoints.find((endpoint) => endpoint.url === webhookURL) ?? (endpoints.length === 1 ? endpoints[0] : undefined);
  const body = { url: webhookURL, events: SUBSCRIPTION_WEBHOOK_EVENTS, format: 'raw', api_version: POLAR_API_VERSION };
  if (!target && endpoints.length > 1)
    throw new Error(`${endpoints.length} webhook endpoints exist and none has url ${webhookURL}; pick one by hand`);
  if (target) {
    await client.write(
      { method: 'PATCH', path: `/v1/webhooks/endpoints/${target.id}`, body: { ...body, enabled: true } },
      target.id
    );
    console.log(`Webhook endpoint ${target.id} keeps its secret; POLAR_WEBHOOK_SECRET stays as it is.`);
    return;
  }
  await client.write({ method: 'POST', path: '/v1/webhooks/endpoints', body }, '<new endpoint id>');
  console.log('A new webhook endpoint was created: set POLAR_WEBHOOK_SECRET to the secret in its response.');
}

export async function archivePacks(client: PolarSetupClient): Promise<void> {
  const path = '/v1/products/?is_archived=false&is_recurring=false&limit=100';
  const packs = (await listItems(client, path, polarProduct)).filter((product) => 'credits' in product.metadata);
  for (const pack of packs)
    await client.write({ method: 'PATCH', path: `/v1/products/${pack.id}`, body: { is_archived: true } }, pack.id);
  if (packs.length === 0) console.log('No credit pack products left to archive.');
}
