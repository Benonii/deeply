import { CHAT_ID_HEADER } from '../../convex/lib/chat';
import { deriveConvexSiteURL, readConvexURL } from './deployment';

const FORWARDED_REQUEST_HEADERS = ['authorization', 'content-type', 'accept', 'mcp-protocol-version', CHAT_ID_HEADER];
const DROPPED_RESPONSE_HEADERS = ['content-encoding', 'content-length', 'transfer-encoding'];

export function readConvexSiteURL(): string {
  return deriveConvexSiteURL(readConvexURL());
}

async function copyResponse(response: Response): Promise<Response> {
  const headers = new Headers(response.headers);
  for (const name of DROPPED_RESPONSE_HEADERS) headers.delete(name);
  const body = await response.arrayBuffer();
  return new Response(body, { status: response.status, statusText: response.statusText, headers });
}

export async function forwardToConvexSite(request: Request, path: string): Promise<Response> {
  const headers = new Headers({ 'accept-encoding': 'identity' });
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const headerValue = request.headers.get(name);
    if (headerValue) headers.set(name, headerValue);
  }
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const response = await fetch(`${readConvexSiteURL()}${path}`, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined
  });
  return copyResponse(response);
}
