import { metadataResponse, oauthProviderAuthServerMetadata } from '@better-auth/oauth-provider';

import { httpAction } from '../_generated/server';
import { createAuth } from '../auth';
import { buildProtectedResourceMetadata, readSiteURL } from '../lib/mcpOAuth';

export const serveAuthorizationServerMetadata = httpAction(async (actionContext, request) =>
  oauthProviderAuthServerMetadata(createAuth(actionContext))(request)
);

export const serveProtectedResourceMetadata = httpAction(async () =>
  metadataResponse(buildProtectedResourceMetadata(readSiteURL()))
);
