import { PAY_AS_YOU_GO_PRODUCT_NAME, PLAN_PRODUCTS } from '../convex/lib/polarCatalog.ts';
import { POLAR_API_VERSION, SUBSCRIPTION_WEBHOOK_EVENTS } from '../convex/lib/polarCatalog.ts';
import { polarList, polarProduct, polarWebhookEndpoint } from '../convex/lib/polarValidators.ts';

import type { z } from 'zod';
import type { PlanProduct } from '../convex/lib/polarTypes.ts';
import type { PaidPlan } from '../convex/lib/types.ts';
import type { PolarSetupClient } from './types.ts';

type PolarProduct = z.infer<typeof polarProduct>;

async function listItems<Schema extends z.ZodType>(client: PolarSetupClient, path: string, schema: Schema) {
  const page = polarList.parse(await client.read(path));
  return page.items.map((listedItem) => schema.parse(listedItem));
}

async function listActiveProductsNamed(client: PolarSetupClient, name: string, isRecurring: boolean) {
  const path = `/v1/products/?query=${encodeURIComponent(name)}&is_archived=false&is_recurring=${isRecurring}&limit=100`;
  return (await listItems(client, path, polarProduct)).filter((product) => product.name === name);
}

function hasExpectedPrice(product: PolarProduct, planProduct: PlanProduct): boolean {
  const prices = product.prices.filter((price) => !price.is_archived);
  const [price] = prices;
  const isFixedMonthly = price?.amount_type === 'fixed' && product.recurring_interval === 'month';
  return prices.length === 1 && isFixedMonthly && price.price_amount === planProduct.priceCents;
}

export async function ensurePlanProduct(client: PolarSetupClient, plan: PaidPlan): Promise<string> {
  const planProduct = PLAN_PRODUCTS[plan];
  const [existing] = await listActiveProductsNamed(client, planProduct.name, true);
  if (existing && !hasExpectedPrice(existing, planProduct))
    throw new Error(`Product ${existing.id} exists with other prices: ${JSON.stringify(existing.prices)}`);
  if (existing) {
    console.log(`Product "${planProduct.name}" exists: ${existing.id}`);
    return existing.id;
  }
  const body = {
    name: planProduct.name,
    description: planProduct.description,
    recurring_interval: 'month',
    prices: [{ amount_type: 'fixed', price_amount: planProduct.priceCents }]
  };
  const created = await client.write({ method: 'POST', path: '/v1/products/', body }, `<new ${plan} product id>`);
  return polarProduct.pick({ id: true }).parse(created).id;
}

async function archiveProducts(client: PolarSetupClient, products: PolarProduct[]): Promise<void> {
  for (const product of products)
    await client.write(
      { method: 'PATCH', path: `/v1/products/${product.id}`, body: { is_archived: true } },
      product.id
    );
}

export async function archivePayAsYouGo(client: PolarSetupClient): Promise<void> {
  const products = await listActiveProductsNamed(client, PAY_AS_YOU_GO_PRODUCT_NAME, true);
  await archiveProducts(client, products);
  if (products.length === 0) console.log(`No "${PAY_AS_YOU_GO_PRODUCT_NAME}" product left to archive.`);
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
  await archiveProducts(client, packs);
  if (packs.length === 0) console.log('No credit pack products left to archive.');
}
