import { components } from './_generated/api';
import { query } from './_generated/server';
import { currentUser } from './auth';
import { hasConnectedClaude } from './lib/claudeConnection';

import type { QueryCtx } from './_generated/server';

const RECENT_REQUEST_LIMIT = 25;

async function hasAppConsent(context: QueryCtx, userId: string): Promise<boolean> {
  const consent = await context.runQuery(components.betterAuth.adapter.findOne, {
    model: 'oauthConsent',
    where: [{ field: 'userId', value: userId }]
  });
  return consent !== null;
}

export const mine = query({
  args: {},
  handler: async (context): Promise<{ isConnected: boolean } | null> => {
    const user = await currentUser(context);
    if (!user) return null;
    const userId = String(user._id);
    const agentKeys = await context.db
      .query('agentKeys')
      .withIndex('by_user', (indexRange) => indexRange.eq('userId', userId))
      .collect();
    const requests = await context.db
      .query('courseRequests')
      .withIndex('by_owner', (indexRange) => indexRange.eq('ownerId', userId))
      .order('desc')
      .take(RECENT_REQUEST_LIMIT);
    const isConnected = hasConnectedClaude({
      hasAppConsent: await hasAppConsent(context, userId),
      agentKeys,
      requests
    });
    return { isConnected };
  }
});
