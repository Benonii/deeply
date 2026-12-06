import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readBillingStatusForSubscription, readVerifiedPolarWebhook } from './polarWebhook';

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

describe('readBillingStatusForSubscription', () => {
  it('maps every subscription status to the wallet billing status', () => {
    assert.equal(readBillingStatusForSubscription('active'), 'active');
    assert.equal(readBillingStatusForSubscription('trialing'), 'active');
    assert.equal(readBillingStatusForSubscription('past_due'), 'past_due');
    assert.equal(readBillingStatusForSubscription('unpaid'), 'past_due');
    assert.equal(readBillingStatusForSubscription('canceled'), 'canceled');
    assert.equal(readBillingStatusForSubscription('incomplete'), null);
  });
});
