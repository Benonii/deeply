import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { archivePacks, ensureBenefit, ensureMeter, ensureProduct, pointWebhook } from './polarSetup.ts';

import type { PolarRequest } from '../convex/lib/polarTypes.ts';
import type { PolarSetupClient } from './types.ts';

interface StoredRecord {
  id: string;
  [field: string]: unknown;
}

function createCatalogClient(webhookURL: string) {
  const collections: Record<string, StoredRecord[]> = {
    meters: [],
    benefits: [],
    products: [
      {
        id: 'pack1',
        name: 'Starter',
        is_archived: false,
        is_recurring: false,
        recurring_interval: null,
        metadata: { credits: 300 },
        prices: [],
        benefits: []
      }
    ],
    'webhooks/endpoints': [{ id: 'endpoint1', url: webhookURL, events: ['order.paid'] }]
  };
  const writes: PolarRequest[] = [];
  const readPath = (path: string) => {
    const match = /^\/v1\/(webhooks\/endpoints|meters|benefits|products)\/?([^/?]*)\/?([a-z]*)/.exec(path);
    if (!match) throw new Error(`unexpected path ${path}`);
    const [, collection, recordID, child] = match;
    return { collection, recordID, child };
  };
  const createRecord = (collection: string, body: Record<string, unknown>): StoredRecord => {
    const record: StoredRecord = { id: `${collection}${collections[collection].length + 1}`, ...body };
    const prices = Array.isArray(body.prices) ? body.prices : [];
    if (collection === 'products')
      Object.assign(record, {
        is_archived: false,
        is_recurring: true,
        metadata: {},
        benefits: [],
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
      const { collection, recordID, child } = readPath(request.path);
      if (!recordID) return createRecord(collection, body);
      const record = collections[collection].find((stored) => stored.id === recordID);
      if (!record) throw new Error(`no ${collection} ${recordID}`);
      if (child === 'benefits')
        record.benefits = (Array.isArray(body.benefits) ? body.benefits : []).map((benefitID) => ({ id: benefitID }));
      else Object.assign(record, body);
      return record;
    }
  };
  return { client, writes, collections };
}

async function runSetup(client: PolarSetupClient, webhookURL: string) {
  const meterID = await ensureMeter(client);
  const benefitID = await ensureBenefit(client, meterID);
  const productID = await ensureProduct(client, meterID, benefitID);
  await pointWebhook(client, webhookURL);
  await archivePacks(client);
  return { meterID, benefitID, productID };
}

describe('Polar setup', () => {
  const webhookURL = 'https://deployment.example/polar/events';

  it('creates the catalog once and finds it by name the second time', async () => {
    const catalog = createCatalogClient(webhookURL);
    const first = await runSetup(catalog.client, webhookURL);
    const firstWrites = catalog.writes.map((write) => `${write.method} ${write.path}`);
    assert.deepEqual(firstWrites, [
      'POST /v1/meters/',
      'POST /v1/benefits/',
      'POST /v1/products/',
      `POST /v1/products/${first.productID}/benefits`,
      'PATCH /v1/webhooks/endpoints/endpoint1',
      'PATCH /v1/products/pack1'
    ]);
    catalog.writes.length = 0;
    const second = await runSetup(catalog.client, webhookURL);
    assert.deepEqual(second, first);
    assert.deepEqual(
      catalog.writes.map((write) => `${write.method} ${write.path}`),
      ['PATCH /v1/webhooks/endpoints/endpoint1']
    );
    assert.equal(catalog.collections['webhooks/endpoints'].length, 1);
  });

  it('refuses to reuse a meter whose aggregation differs', async () => {
    const catalog = createCatalogClient(webhookURL);
    catalog.collections.meters.push({ id: 'meter9', name: 'Deeply usage', filter: {}, aggregation: { func: 'count' } });
    await assert.rejects(ensureMeter(catalog.client), /another filter or aggregation/);
  });
});
