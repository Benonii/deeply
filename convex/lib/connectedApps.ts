import { getOAuthProviderApi } from '@better-auth/oauth-provider';
import { APIError, createAuthEndpoint, isAPIError, sessionMiddleware } from 'better-auth/api';
import { z } from 'zod';

import type { OAuthOptions, Scope } from '@better-auth/oauth-provider';
import type { BetterAuthPlugin, GenericEndpointContext } from 'better-auth';
import type { ConnectedAppView, McpAccessTokenCheck, OAuthClientRow, OAuthConsentRow } from './types';

const CONNECTION_MODELS = ['oauthAccessToken', 'oauthRefreshToken', 'oauthConsent'];

function readProviderOptions(context: GenericEndpointContext): OAuthOptions<Scope[]> {
  const provider = context.context.getPlugin('oauth-provider') as { options?: OAuthOptions<Scope[]> } | null;
  if (!provider?.options) throw new APIError('INTERNAL_SERVER_ERROR', { message: 'The OAuth provider is not set up.' });
  return provider.options;
}

async function checkAccessToken(context: GenericEndpointContext, token: string): Promise<McpAccessTokenCheck> {
  try {
    const payload = await getOAuthProviderApi(context, readProviderOptions(context)).validateAccessToken(token);
    if (!payload.active || typeof payload.sub !== 'string' || typeof payload.client_id !== 'string') {
      return { status: 'inactive' };
    }
    const scopes = typeof payload.scope === 'string' ? payload.scope.split(' ').filter(Boolean) : [];
    return { status: 'active', userId: payload.sub, clientId: payload.client_id, scopes, audience: payload.aud };
  } catch (error) {
    if (isAPIError(error)) return { status: 'inactive' };
    throw error;
  }
}

async function listConnectedApps(context: GenericEndpointContext, userId: string): Promise<ConnectedAppView[]> {
  const consents = await context.context.adapter.findMany<OAuthConsentRow>({
    model: 'oauthConsent',
    where: [{ field: 'userId', value: userId }]
  });
  const clientIds = [...new Set(consents.map((consent) => consent.clientId))];
  const clients = clientIds.length
    ? await context.context.adapter.findMany<OAuthClientRow>({
        model: 'oauthClient',
        where: [{ field: 'clientId', operator: 'in', value: clientIds }]
      })
    : [];
  const nameByClientId = new Map(
    clients.filter((client) => client.name?.trim()).map((client) => [client.clientId, String(client.name)])
  );
  return consents
    .map((consent) => ({
      clientId: consent.clientId,
      name: nameByClientId.get(consent.clientId) ?? 'Unnamed app',
      scopes: consent.scopes,
      connectedAt: new Date(consent.createdAt).getTime()
    }))
    .sort((left, right) => right.connectedAt - left.connectedAt);
}

async function revokeConnectedApp(context: GenericEndpointContext, userId: string, clientId: string): Promise<void> {
  for (const model of CONNECTION_MODELS) {
    await context.context.adapter.deleteMany({
      model,
      where: [
        { field: 'clientId', value: clientId },
        { field: 'userId', value: userId }
      ]
    });
  }
}

export const connectedApps = () =>
  ({
    id: 'connected-apps',
    endpoints: {
      checkMcpAccessToken: createAuthEndpoint(
        '/mcp/check-access-token',
        { method: 'POST', body: z.object({ token: z.string() }), metadata: { SERVER_ONLY: true } },
        async (context) => context.json(await checkAccessToken(context, context.body.token))
      ),
      listConnectedApps: createAuthEndpoint(
        '/connected-apps',
        { method: 'GET', use: [sessionMiddleware] },
        async (context) => context.json(await listConnectedApps(context, context.context.session.user.id))
      ),
      revokeConnectedApp: createAuthEndpoint(
        '/connected-apps/revoke',
        { method: 'POST', use: [sessionMiddleware], body: z.object({ clientId: z.string().min(1) }) },
        async (context) => {
          await revokeConnectedApp(context, context.context.session.user.id, context.body.clientId);
          return context.json({ status: 'revoked' });
        }
      )
    }
  }) satisfies BetterAuthPlugin;
