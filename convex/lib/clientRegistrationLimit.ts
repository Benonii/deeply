import { APIError, createAuthMiddleware } from 'better-auth/api';
import { rateLimiter } from '../rateLimits';

import type { GenericCtx } from '@convex-dev/better-auth';
import type { DataModel } from '../_generated/dataModel';

const CLIENT_REGISTRATION_PATH = '/oauth2/register';

export function limitClientRegistration(context: GenericCtx<DataModel>) {
  return createAuthMiddleware(async (endpointContext) => {
    if (endpointContext.path !== CLIENT_REGISTRATION_PATH || !('runMutation' in context)) return;
    const allowance = await rateLimiter.limit(context, 'oauthClientRegisterGlobal');
    if (allowance.ok) return;
    throw new APIError('TOO_MANY_REQUESTS', {
      error: 'temporarily_unavailable',
      error_description: 'Too many apps connected just now. Try again in a minute.'
    });
  });
}
