import { defineIntegration } from '@farm.js/core/integrations';
import { forwardToConvexSite } from './convexSite';

const DISCOVERY_PATHS = [
  '/.well-known/oauth-protected-resource',
  '/.well-known/oauth-protected-resource/[...path]',
  '/.well-known/oauth-authorization-server',
  '/.well-known/oauth-authorization-server/[...path]'
];

export function oauthDiscovery() {
  return defineIntegration({
    category: 'oauth-discovery',
    type: 'convex-oauth-discovery',
    instance: {},
    routes: DISCOVERY_PATHS.map((path) => ({
      path,
      methods: ['GET'],
      handler: (request: Request) => forwardToConvexSite(request, new URL(request.url).pathname)
    }))
  });
}
