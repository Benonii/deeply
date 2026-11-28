import type { ConvexBetterAuth, OAuthRedirect } from '../types';

function isDocumentNavigation(request: Request): boolean {
  return request.method === 'GET' && request.headers.get('sec-fetch-mode') === 'navigate';
}

async function readRedirectBody(response: Response): Promise<string | null> {
  if (!response.headers.get('content-type')?.includes('application/json')) return null;
  const body = (await response
    .clone()
    .json()
    .catch(() => null)) as Partial<OAuthRedirect> | null;
  return body?.redirect === true && typeof body.url === 'string' ? body.url : null;
}

export function withNavigationRedirects(auth: ConvexBetterAuth): ConvexBetterAuth {
  return {
    ...auth,
    handler: async (request) => {
      const response = await auth.handler(request);
      if (!isDocumentNavigation(request)) return response;
      const location = await readRedirectBody(response);
      if (!location) return response;
      const headers = new Headers({ location });
      for (const cookie of response.headers.getSetCookie()) headers.append('set-cookie', cookie);
      return new Response(null, { status: 302, headers });
    }
  };
}
