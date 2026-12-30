import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readPlanForSubscription, readVerifiedPolarWebhook } from './polarWebhook';

const secret = 'whsec_dGVzdC1zZWNyZXQtZm9yLXdlYmhvb2tz';
const body = JSON.stringify({ type: 'subscription.active' });
const now = Date.UTC(2026, 11, 6, 17);

async function signWebhook(signingKey: Uint8Array<ArrayBuffer>, timestamp: number): Promise<Request> {
  const webhookID = 'msg_1';
  const key = await crypto.subtle.importKey('raw', signingKey, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const content = new TextEncoder().encode(`${webhookID}.${timestamp}.${body}`);
  const signature = Buffer.from(await crypto.subtle.sign('HMAC', key, content)).toString('base64');
  return new Request('https://example.test/polar/events', {
    method: 'POST',
    headers: {
      'webhook-id': webhookID,
      'webhook-timestamp': String(timestamp),
      'webhook-signature': `v1,${signature}`
    },
    body
  });
}

const textKey = new TextEncoder().encode(secret);

describe('readVerifiedPolarWebhook', () => {
  it('returns the body of a correctly signed webhook', async () => {
    assert.equal(await readVerifiedPolarWebhook(await signWebhook(textKey, now / 1000), secret, now), body);
  });

  it('rejects a webhook signed with another secret', async () => {
    const otherKey = new TextEncoder().encode('whsec_other');
    assert.equal(await readVerifiedPolarWebhook(await signWebhook(otherKey, now / 1000), secret, now), null);
  });

  it('rejects a replayed webhook older than five minutes', async () => {
    const request = await signWebhook(textKey, now / 1000 - 301);
    assert.equal(await readVerifiedPolarWebhook(request, secret, now), null);
  });
});

describe('readPlanForSubscription', () => {
  it('gives an active or trialing subscription the plan of its product', () => {
    assert.equal(readPlanForSubscription('active', 'plus'), 'plus');
    assert.equal(readPlanForSubscription('trialing', 'pro'), 'pro');
  });

  it('drops a failed, ended or paused subscription to free', () => {
    for (const status of ['past_due', 'unpaid', 'canceled', 'incomplete_expired', 'paused', 'trial_ended'] as const)
      assert.equal(readPlanForSubscription(status, 'pro'), 'free');
  });

  it('ignores a subscription still waiting for its first payment', () => {
    assert.equal(readPlanForSubscription('incomplete', 'plus'), null);
  });
});
