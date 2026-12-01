import { type HttpRouter, httpRouter, type PublicHttpAction } from 'convex/server';
import { internal } from './_generated/api';
import { httpAction } from './_generated/server';
import { authComponent, createAuth } from './auth';
import { creditsForOrder, polar } from './billing';
import { resignPolarWebhook } from './lib/polarWebhook';
import { handleChatRequest } from './chat/endpoint';
import { handleRealtimeSecretRequest } from './chat/realtimeSecret';
import { handleTranscribeRequest } from './chat/transcribe';
import { handleAgentRequest, rejectAgentStream } from './mcp/endpoint';
import { serveAuthorizationServerMetadata, serveProtectedResourceMetadata } from './mcp/oauthDiscovery';
import {
  AUTH_BASE_PATH,
  AUTHORIZATION_SERVER_METADATA_PATH,
  MCP_PATH,
  PROTECTED_RESOURCE_METADATA_PATH
} from './lib/mcpOAuth';

import type { HttpActionInternals } from './lib/types';

const http = httpRouter();

authComponent.registerRoutesLazy(http, createAuth, { basePath: AUTH_BASE_PATH });

let polarHandler: PublicHttpAction | undefined;
const capturePolarRoute = {
  route: ({ handler }: { handler: PublicHttpAction }) => {
    polarHandler = handler;
  }
} as unknown as HttpRouter;

polar.registerRoutes(capturePolarRoute, {
  events: {
    'order.paid': async (context, event) => {
      const { userId, credits } = await creditsForOrder(event.data);
      if (!userId || credits <= 0) {
        console.error('order.paid without a resolvable user or pack', event.data.id);
        return;
      }
      await context.runMutation(internal.wallet.credit, { userId, credits, ref: `polar:${event.data.id}` });
    }
  }
});

const handlePolarEvent = (polarHandler as unknown as HttpActionInternals)._handler;

http.route({
  path: '/polar/events',
  method: 'POST',
  handler: httpAction(async (context, request) => {
    const verifiedRequest = await resignPolarWebhook(request, process.env.POLAR_WEBHOOK_SECRET ?? '');
    if (!verifiedRequest) {
      console.error('Polar webhook rejected: signature did not match POLAR_WEBHOOK_SECRET');
      return new Response('Forbidden', { status: 403 });
    }
    return handlePolarEvent(context, verifiedRequest);
  })
});

http.route({ path: '/chat', method: 'POST', handler: handleChatRequest });
http.route({ path: '/transcribe', method: 'POST', handler: handleTranscribeRequest });
http.route({ path: '/transcribe/live', method: 'POST', handler: handleRealtimeSecretRequest });

http.route({ path: '/mcp', method: 'POST', handler: handleAgentRequest });
http.route({ path: '/mcp', method: 'GET', handler: rejectAgentStream });
http.route({ path: '/mcp', method: 'DELETE', handler: rejectAgentStream });

for (const path of [AUTHORIZATION_SERVER_METADATA_PATH, `${AUTHORIZATION_SERVER_METADATA_PATH}${AUTH_BASE_PATH}`]) {
  http.route({ path, method: 'GET', handler: serveAuthorizationServerMetadata });
}
for (const path of [PROTECTED_RESOURCE_METADATA_PATH, `${PROTECTED_RESOURCE_METADATA_PATH}${MCP_PATH}`]) {
  http.route({ path, method: 'GET', handler: serveProtectedResourceMetadata });
}

export default http;
