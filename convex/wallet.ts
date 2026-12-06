import { v } from 'convex/values';
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { currentUser } from './auth';
import { isAdminEmail, isAdminUser } from './lib/admin';
import { FREE_START_MICROS } from './lib/billingPolicy';
import { COST, FREE_CREDITS_ON_SIGNUP } from './lib/pricing';
import { rateLimiter } from './rateLimits';

const usageKind = v.union(v.literal('simplify'), v.literal('generateCourse'));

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
    credits: FREE_CREDITS_ON_SIGNUP,
    lifetimePurchased: 0,
    freeStartLeftMicros: FREE_START_MICROS
  });
  await context.db.insert('ledger', { userId, delta: FREE_CREDITS_ON_SIGNUP, reason: 'signup' });
  return (await context.db.get(id))!;
}

export const me = query({
  args: {},
  handler: async (context) => {
    const user = await currentUser(context);
    if (!user) return null;
    const wallet = await context.db
      .query('wallets')
      .withIndex('by_user', (indexRange) => indexRange.eq('userId', user._id))
      .unique();
    return {
      userId: user._id,
      name: user.name,
      email: user.email,
      image: user.image ?? null,
      credits: wallet ? wallet.credits : FREE_CREDITS_ON_SIGNUP,
      isUnlimited: isAdminEmail(user.email),
      costs: COST
    };
  }
});

export const ensure = mutation({
  args: {},
  handler: async (context) => {
    const user = await currentUser(context);
    if (!user) return null;
    const wallet = await ensureWallet(context, user._id);
    return wallet.credits;
  }
});

export const history = query({
  args: {},
  handler: async (context) => {
    const user = await currentUser(context);
    if (!user) return [];
    const rows = await context.db
      .query('ledger')
      .withIndex('by_user', (indexRange) => indexRange.eq('userId', user._id))
      .order('desc')
      .take(50);
    return rows.map((entry) => ({ id: entry._id, at: entry._creationTime, delta: entry.delta, reason: entry.reason }));
  }
});

export const charge = internalMutation({
  args: { userId: v.string(), kind: usageKind, ref: v.string() },
  handler: async (context, { userId, kind, ref }) => {
    const wallet = await ensureWallet(context, userId);
    if (await isAdminUser(context, userId)) {
      await context.db.insert('ledger', { userId, delta: 0, reason: kind, ref });
      return { ok: true as const, credits: wallet.credits };
    }
    const cost = COST[kind];
    if (wallet.credits < cost) return { ok: false as const, credits: wallet.credits };
    await context.db.patch(wallet._id, { credits: wallet.credits - cost });
    await context.db.insert('ledger', { userId, delta: -cost, reason: kind, ref });
    return { ok: true as const, credits: wallet.credits - cost };
  }
});

export const refund = internalMutation({
  args: { userId: v.string(), kind: usageKind, ref: v.string() },
  handler: async (context, { userId, kind, ref }) => {
    const refundReference = `refund:${ref}`;
    const already = await context.db
      .query('ledger')
      .withIndex('by_ref', (indexRange) => indexRange.eq('ref', refundReference))
      .first();
    if (already) return;
    const charged = await context.db
      .query('ledger')
      .withIndex('by_ref', (indexRange) => indexRange.eq('ref', ref))
      .first();
    if (!charged || charged.userId !== userId || charged.delta >= 0) return;
    const wallet = await ensureWallet(context, userId);
    await context.db.patch(wallet._id, { credits: wallet.credits - charged.delta });
    await context.db.insert('ledger', { userId, delta: -charged.delta, reason: 'refund', ref: refundReference });
    void kind;
  }
});

export const credit = internalMutation({
  args: { userId: v.string(), credits: v.number(), ref: v.string() },
  handler: async (context, { userId, credits, ref }) => {
    const already = await context.db
      .query('ledger')
      .withIndex('by_ref', (indexRange) => indexRange.eq('ref', ref))
      .first();
    if (already) return { applied: false };
    const wallet = await ensureWallet(context, userId);
    await context.db.patch(wallet._id, {
      credits: wallet.credits + credits,
      lifetimePurchased: wallet.lifetimePurchased + credits
    });
    await context.db.insert('ledger', { userId, delta: credits, reason: 'purchase', ref });
    return { applied: true };
  }
});
