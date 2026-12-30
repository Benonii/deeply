import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { archivePacks, archivePayAsYouGo, ensurePlanProduct, pointWebhook } from './polarSetup.ts';

import type { PolarRequest } from '../convex/lib/polarTypes.ts';
import type { PolarSetupClient } from './types.ts';

interface StoredRecord {
  id: string;
  [field: string]: unknown;
}

function createCatalogClient(webhookURL: string) {
  const collections: Record<string, StoredRecord[]> = {
    products: [
      {
        id: 'pack1',
        name: 'Starter',
        is_archived: false,
        is_recurring: false,
        recurring_interval: null,
        metadata: { credits: 300 },
        prices: []
      },
      {
        id: 'payg1',
        name: 'Deeply pay as you go',
        is_archived: false,
        is_recurring: true,
        recurring_interval: 'month',
        metadata: {},
        prices: [{ amount_type: 'fixed', is_archived: false, price_amount: 300 }]
      }
    ],
    'webhooks/endpoints': [{ id: 'endpoint1', url: webhookURL, events: ['order.paid'] }]
  };
  const writes: PolarRequest[] = [];
  const readPath = (path: string) => {
    const match = /^\/v1\/(webhooks\/endpoints|products)\/?([^/?]*)/.exec(path);
    if (!match) throw new Error(`unexpected path ${path}`);
    const [, collection, recordID] = match;
    return { collection, recordID };
  };
  const createRecord = (collection: string, body: Record<string, unknown>): StoredRecord => {
    const record: StoredRecord = { id: `${collection}${collections[collection].length + 1}`, ...body };
    const prices = Array.isArray(body.prices) ? body.prices : [];
    if (collection === 'products')
      Object.assign(record, {
        is_archived: false,
        is_recurring: true,
        metadata: {},
        prices: prices.map((price) => ({ ...price, is_archived: false }))
      });
    collections[collection].push(record);
    return record;
  };
  const client: PolarSetupClient = {
    read: async (path) => ({
      items: collections[readPath(path).collection].filter((record) => record.is_archived !== true)
    }),
    write: async (request) => {
      writes.push(request);
      const body: Record<string, unknown> = { ...(request.body ?? {}) };
      const { collection, recordID } = readPath(request.path);
      if (!recordID) return createRecord(collection, body);
      const record = collections[collection].find((stored) => stored.id === recordID);
      if (!record) throw new Error(`no ${collection} ${recordID}`);
      return Object.assign(record, body);
    }
  };
  return { client, writes, collections };
}

async function runSetup(client: PolarSetupClient, webhookURL: string) {
  const plusProductID = await ensurePlanProduct(client, 'plus');
  const proProductID = await ensurePlanProduct(client, 'pro');
  await pointWebhook(client, webhookURL);
  await archivePacks(client);
  await archivePayAsYouGo(client);
  return { plusProductID, proProductID };
}

describe('Polar setup', () => {
  const webhookURL = 'https://deployment.example/polar/events';

  it('creates the two monthly plans once and finds them by name the second time', async () => {
    const catalog = createCatalogClient(webhookURL);
    const first = await runSetup(catalog.client, webhookURL);
    assert.deepEqual(
      catalog.writes.map((write) => `${write.method} ${write.path}`),
      [
        'POST /v1/products/',
        'POST /v1/products/',
        'PATCH /v1/webhooks/endpoints/endpoint1',
        'PATCH /v1/products/pack1',
        'PATCH /v1/products/payg1'
      ]
    );
    assert.deepEqual(catalog.writes[0].body, {
      name: 'Deeply Plus',
      description: '$3 of Deeply use every week, 4x the free plan. Resets Monday 00:00 UTC.',
      recurring_interval: 'month',
      prices: [{ amount_type: 'fixed', price_amount: 800 }]
    });
    assert.deepEqual(catalog.writes[1].body, {
      name: 'Deeply Pro',
      description: '$9 of Deeply use every week, 12x the free plan. Resets Monday 00:00 UTC.',
      recurring_interval: 'month',
      prices: [{ amount_type: 'fixed', price_amount: 2000 }]
    });
    catalog.writes.length = 0;
    const second = await runSetup(catalog.client, webhookURL);
    assert.deepEqual(second, first);
    assert.notEqual(first.plusProductID, first.proProductID);
    assert.deepEqual(
      catalog.writes.map((write) => `${write.method} ${write.path}`),
      ['PATCH /v1/webhooks/endpoints/endpoint1']
    );
    assert.equal(catalog.collections['webhooks/endpoints'].length, 1);
  });

  it('refuses to reuse a plan product with another price', async () => {
    const catalog = createCatalogClient(webhookURL);
    catalog.collections.products.push({
      id: 'plus9',
      name: 'Deeply Plus',
      is_archived: false,
      is_recurring: true,
      recurring_interval: 'month',
      metadata: {},
      prices: [{ amount_type: 'fixed', is_archived: false, price_amount: 500 }]
    });
    await assert.rejects(ensurePlanProduct(catalog.client, 'plus'), /exists with other prices/);
  });
});
