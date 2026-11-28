import { createClient, type GenericCtx } from '@convex-dev/better-auth';
import { convex } from '@convex-dev/better-auth/plugins';
import { betterAuth, type BetterAuthOptions } from 'better-auth/minimal';
import { oneTimeToken } from 'better-auth/plugins/one-time-token';
import { components } from './_generated/api';
import type { DataModel } from './_generated/dataModel';
import { query } from './_generated/server';
import authConfig from './auth.config';
import authSchema from './betterAuth/schema';
import { limitClientRegistration } from './lib/clientRegistrationLimit';
import { connectedApps } from './lib/connectedApps';
import { DISABLED_OAUTH_PATHS, mcpOAuthProvider } from './lib/mcpOAuthProvider';
import { readSiteURL } from './lib/mcpOAuth';

export const authComponent = createClient<DataModel, typeof authSchema>(components.betterAuth, {
  local: { schema: authSchema }
});

function socialProviders(): BetterAuthOptions['socialProviders'] {
  const providers: NonNullable<BetterAuthOptions['socialProviders']> = {};
  if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
    providers.github = { clientId: process.env.GITHUB_CLIENT_ID, clientSecret: process.env.GITHUB_CLIENT_SECRET };
  }
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    providers.google = { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET };
  }
  return providers;
}

export const createAuthOptions = (context: GenericCtx<DataModel>) => {
  const siteURL = readSiteURL();
  return {
    baseURL: siteURL,
    trustedOrigins: [siteURL],
    disabledPaths: DISABLED_OAUTH_PATHS,
    database: authComponent.adapter(context),
    socialProviders: socialProviders(),
    emailAndPassword: { enabled: process.env.AUTH_DEV_PASSWORD === '1', requireEmailVerification: false },
    hooks: { before: limitClientRegistration(context) },
    plugins: [convex({ authConfig }), oneTimeToken(), mcpOAuthProvider(siteURL), connectedApps()]
  } satisfies BetterAuthOptions;
};

export const createAuth = (context: GenericCtx<DataModel>) => betterAuth(createAuthOptions(context));

export async function currentUser(context: GenericCtx<DataModel>) {
  return (await authComponent.safeGetAuthUser(context)) ?? null;
}

export const providers = query({
  args: {},
  handler: async () => ({
    github: !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
    google: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)
  })
});
