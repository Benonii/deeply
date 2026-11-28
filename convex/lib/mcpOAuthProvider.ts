import { oauthProvider } from '@better-auth/oauth-provider';

import {
  ACCESS_TOKEN_LIFETIME_SECONDS,
  CONNECT_PAGE_PATH,
  OAUTH_SCOPES,
  REFRESH_TOKEN_LIFETIME_SECONDS,
  readMcpResourceURL
} from './mcpOAuth';

export const DISABLED_OAUTH_PATHS = [
  '/oauth2/create-client',
  '/oauth2/get-client',
  '/oauth2/get-clients',
  '/oauth2/update-client',
  '/oauth2/delete-client',
  '/oauth2/client/rotate-secret',
  '/oauth2/client/rotate-keys',
  '/oauth2/update-consent',
  '/oauth2/userinfo',
  '/oauth2/end-session',
  '/oauth2/end-session/confirm'
];

export function mcpOAuthProvider(siteURL: string) {
  const resourceURL = readMcpResourceURL(siteURL);
  return oauthProvider({
    loginPage: CONNECT_PAGE_PATH,
    consentPage: CONNECT_PAGE_PATH,
    scopes: OAUTH_SCOPES,
    grantTypes: ['authorization_code', 'refresh_token'],
    disableJwtPlugin: true,
    resources: [resourceURL],
    resourceSeedScope: 'process',
    clientRegistrationDefaultResources: [resourceURL],
    clientRegistrationDefaultScopes: OAUTH_SCOPES,
    clientRegistrationDefaultApplicationType: 'infer',
    allowDynamicClientRegistration: true,
    allowUnauthenticatedClientRegistration: true,
    clientPrivileges: () => false,
    resourcePrivileges: () => false,
    accessTokenExpiresIn: ACCESS_TOKEN_LIFETIME_SECONDS,
    refreshTokenExpiresIn: REFRESH_TOKEN_LIFETIME_SECONDS
  });
}
