import { createAuthClient } from 'better-auth/react';
import { convexClient } from '@convex-dev/better-auth/client/plugins';
import { oneTimeTokenClient } from 'better-auth/client/plugins';
import { oauthProviderClient } from '@better-auth/oauth-provider/client';

export function makeAuthClient() {
  return createAuthClient({
    plugins: [convexClient(), oneTimeTokenClient(), oauthProviderClient()]
  });
}
export type AuthClient = ReturnType<typeof makeAuthClient>;

let client: AuthClient | null = null;
export function getAuthClient() {
  return client;
}
export function setAuthClient(nextClient: AuthClient | null) {
  client = nextClient;
}
