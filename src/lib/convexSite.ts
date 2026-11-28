import { deriveConvexSiteURL, readConvexURL } from './deployment';

const FORWARDED_REQUEST_HEADERS = ['authorization', 'content-type', 'accept', 'mcp-protocol-version'];

export function readConvexSiteURL(): string {
  return deriveConvexSiteURL(readConvexURL());
}

export async function forwardToConvexSite(request: Request, path: string): Promise<Response> {
  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  return fetch(`${readConvexSiteURL()}${path}`, {
    method: request.method,
    headers,
    body: hasBody ? await request.text() : undefined
  });
}
