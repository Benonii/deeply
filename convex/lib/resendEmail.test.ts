import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { sendResendEmail } from './resendEmail';

const realFetch = globalThis.fetch;
const email = { from: 'Deeply <alerts@example.com>', to: 'owner@example.com', subject: 'Cost', text: 'Body' };

function stubFetch(respond: () => Response | Promise<Response>) {
  const calls: { url: string; options: RequestInit | undefined }[] = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    return await respond();
  };
  return calls;
}

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe('sendResendEmail', () => {
  it('posts the email to Resend with the API key', async () => {
    const calls = stubFetch(() => Response.json({ id: 'email-1' }));
    assert.deepEqual(await sendResendEmail(email, 'resend-key'), { kind: 'sent' });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.resend.com/emails');
    assert.equal(calls[0].options?.method, 'POST');
    assert.deepEqual(calls[0].options?.headers, {
      authorization: 'Bearer resend-key',
      'content-type': 'application/json'
    });
    assert.deepEqual(JSON.parse(String(calls[0].options?.body)), email);
  });

  it('reports a rejected send with its status', async () => {
    stubFetch(() => new Response('{"message":"invalid from"}', { status: 422 }));
    assert.deepEqual(await sendResendEmail(email, 'resend-key'), {
      kind: 'failed',
      message: '422 {"message":"invalid from"}'
    });
  });

  it('reports a network failure', async () => {
    stubFetch(() => Promise.reject(new Error('connection reset')));
    assert.deepEqual(await sendResendEmail(email, 'resend-key'), { kind: 'failed', message: 'connection reset' });
  });
});
