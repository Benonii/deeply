import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { currentUser } from './auth';
import { readPlan } from './lib/billingPolicy';
import { rateLimiter } from './rateLimits';

export async function getWallet(context: QueryCtx, userId: string) {
  return await context.db
    .query('wallets')
    .withIndex('by_user', (indexRange) => indexRange.eq('userId', userId))
    .unique();
}

export async function ensureWallet(context: MutationCtx, userId: string) {
  const existing = await getWallet(context, userId);
  if (existing) return existing;
  await rateLimiter.limit(context, 'walletCreateGlobal', { throws: true });
  const id = await context.db.insert('wallets', { userId, credits: 0, lifetimePurchased: 0 });
  return (await context.db.get(id))!;
}

export const me = query({
  args: {},
  handler: async (context) => {
    const user = await currentUser(context);
    if (!user) return null;
    return { userId: user._id, name: user.name, email: user.email, image: user.image ?? null };
  }
});

export const ensure = mutation({
  args: {},
  handler: async (context) => {
    const user = await currentUser(context);
    if (!user) return null;
    return readPlan(await ensureWallet(context, user._id));
  }
});
