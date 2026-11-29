import { getAuthClient } from './authClient';

import type { ConnectedAppView } from '../../convex/lib/types';
import type { AuthorizationRequestView, OAuthRedirect, PublicOAuthClient } from '../types';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

const SCOPE_DESCRIPTIONS: Record<string, string> = {
  courses: 'Start, build and read your Deeply courses as you',
  offline_access: 'Stay connected until you disconnect it on your Account page'
};

function readRedirectURL(redirectURI: string | null): URL | null {
  try {
    return redirectURI ? new URL(redirectURI) : null;
  } catch {
    return null;
  }
}

export function readAuthorizationRequest(search: string): AuthorizationRequestView | null {
  const searchParameters = new URLSearchParams(search);
  const clientID = searchParameters.get('client_id');
  const redirectURL = readRedirectURL(searchParameters.get('redirect_uri'));
  if (!searchParameters.has('sig') || !clientID || !redirectURL) return null;
  return {
    clientID,
    scopes: (searchParameters.get('scope') ?? '').split(' ').filter(Boolean),
    redirectHost: redirectURL.host,
    isLoopbackRedirect: LOOPBACK_HOSTS.has(redirectURL.hostname)
  };
}

export function describeScope(scope: string): string {
  return SCOPE_DESCRIPTIONS[scope] ?? scope;
}

export async function fetchPublicClient(clientID: string): Promise<PublicOAuthClient | null> {
  const response = await getAuthClient()?.$fetch<PublicOAuthClient>('/oauth2/public-client', {
    method: 'GET',
    query: { client_id: clientID }
  });
  return response?.data ?? null;
}

export async function answerConsent(shouldAccept: boolean): Promise<string> {
  const response = await getAuthClient()?.$fetch<OAuthRedirect>('/oauth2/consent', {
    method: 'POST',
    body: { accept: shouldAccept }
  });
  if (!response?.data?.url)
    throw new Error(response?.error?.message ?? 'That request expired. Start again from your app.');
  return response.data.url;
}

export async function listConnectedApps(): Promise<ConnectedAppView[]> {
  const response = await getAuthClient()?.$fetch<ConnectedAppView[]>('/connected-apps', { method: 'GET' });
  return response?.data ?? [];
}

export async function revokeConnectedApp(clientId: string): Promise<void> {
  const response = await getAuthClient()?.$fetch('/connected-apps/revoke', { method: 'POST', body: { clientId } });
  if (response?.error) throw new Error(response.error.message ?? 'Could not disconnect that app.');
}
