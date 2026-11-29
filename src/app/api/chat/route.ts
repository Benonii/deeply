import { createEndpoint } from '@farm.js/core/api';
import { deriveConvexSiteURL, readConvexURL } from '@/lib/deployment';

const FORWARDED_HEADERS = ['authorization', 'content-type', 'accept'];

export const POST = createEndpoint(async ({ request }) => {
  const headers = new Headers();
  for (const name of FORWARDED_HEADERS) {
    const headerValue = request.headers.get(name);
    if (headerValue) headers.set(name, headerValue);
  }
  return fetch(`${deriveConvexSiteURL(readConvexURL())}/chat`, {
    method: 'POST',
    headers,
    body: await request.text()
  });
});
