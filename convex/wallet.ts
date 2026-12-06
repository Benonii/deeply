import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { currentUser } from './auth';
import { FREE_START_MICROS, readFreeStartFromCredits } from './lib/billingPolicy';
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
  const id = await context.db.insert('wallets', {
    userId,
    credits: 0,
    lifetimePurchased: 0,
    freeStartLeftMicros: FREE_START_MICROS
  });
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
    const wallet = await ensureWallet(context, user._id);
    return wallet.freeStartLeftMicros ?? FREE_START_MICROS;
  }
});

export const moveCreditsToFreeStart = internalMutation({
  args: {},
  handler: async (context) => {
    const wallets = await context.db.query('wallets').collect();
    let movedCount = 0;
    for (const wallet of wallets) {
      if (wallet.freeStartLeftMicros !== undefined) continue;
      await context.db.patch(wallet._id, { freeStartLeftMicros: readFreeStartFromCredits(wallet.credits) });
      movedCount += 1;
    }
    return { walletCount: wallets.length, movedCount };
  }
});
