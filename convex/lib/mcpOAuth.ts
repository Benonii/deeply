import type { ProtectedResourceMetadata } from './types';

export const MCP_SCOPE = 'courses';
export const OFFLINE_ACCESS_SCOPE = 'offline_access';
export const OAUTH_SCOPES = [MCP_SCOPE, OFFLINE_ACCESS_SCOPE];

export const MCP_PATH = '/api/mcp';
export const AUTH_BASE_PATH = '/api/auth';
export const CONNECT_PAGE_PATH = '/connect';
export const PROTECTED_RESOURCE_METADATA_PATH = '/.well-known/oauth-protected-resource';
export const AUTHORIZATION_SERVER_METADATA_PATH = '/.well-known/oauth-authorization-server';

export const CLAUDE_CALLBACK_URL = 'https://claude.ai/api/mcp/auth_callback';

export const ACCESS_TOKEN_LIFETIME_SECONDS = 60 * 60;
export const REFRESH_TOKEN_LIFETIME_SECONDS = 60 * 60 * 24 * 30;

export function readSiteURL(): string {
  return (process.env.SITE_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
}

export function readMcpResourceURL(siteURL: string): string {
  return `${siteURL}${MCP_PATH}`;
}

export function readIssuerURL(siteURL: string): string {
  return `${siteURL}${AUTH_BASE_PATH}`;
}

export function readProtectedResourceMetadataURL(siteURL: string): string {
  return `${siteURL}${PROTECTED_RESOURCE_METADATA_PATH}${MCP_PATH}`;
}

export function buildProtectedResourceMetadata(siteURL: string): ProtectedResourceMetadata {
  return {
    resource: readMcpResourceURL(siteURL),
    authorization_servers: [readIssuerURL(siteURL)],
    scopes_supported: [MCP_SCOPE],
    bearer_methods_supported: ['header'],
    resource_name: 'Deeply'
  };
}

export function buildBearerChallenge(siteURL: string, hasRejectedToken: boolean): string {
  const parameters = [
    `resource_metadata="${readProtectedResourceMetadataURL(siteURL)}"`,
    `scope="${MCP_SCOPE}"`,
    ...(hasRejectedToken ? ['error="invalid_token"'] : [])
  ];
  return `Bearer ${parameters.join(', ')}`;
}

export function hasMcpAudience(audience: unknown, resourceURL: string): boolean {
  if (typeof audience === 'string') return audience === resourceURL;
  return Array.isArray(audience) && audience.includes(resourceURL);
}
