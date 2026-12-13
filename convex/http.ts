import { httpRouter } from 'convex/server';
import { authComponent, createAuth } from './auth';
import { handleChatRequest } from './chat/endpoint';
import { handleRealtimeSecretRequest } from './chat/realtimeSecret';
import { handleTranscribeRequest } from './chat/transcribe';
import { handleAgentRequest, rejectAgentStream } from './mcp/endpoint';
import { handlePolarWebhook } from './polarWebhooks';
import { serveAuthorizationServerMetadata, serveProtectedResourceMetadata } from './mcp/oauthDiscovery';
import {
  AUTH_BASE_PATH,
  AUTHORIZATION_SERVER_METADATA_PATH,
  MCP_PATH,
  PROTECTED_RESOURCE_METADATA_PATH
} from './lib/mcpOAuth';

const http = httpRouter();

authComponent.registerRoutesLazy(http, createAuth, { basePath: AUTH_BASE_PATH });

http.route({ path: '/polar/events', method: 'POST', handler: handlePolarWebhook });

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
