import { mutation, query } from './_generated/server';
import { v } from 'convex/values';
import { currentUser } from './auth';

export const get = query({
  args: { deviceId: v.string() },
  handler: async (context, { deviceId }) => {
    const user = await currentUser(context);
    if (user) {
      const mine = await context.db
        .query('progress')
        .withIndex('by_user', (indexRange) => indexRange.eq('userId', user._id))
        .first();
      if (mine) return mine;
    }
    return await context.db
      .query('progress')
      .withIndex('by_device', (indexRange) => indexRange.eq('deviceId', deviceId))
      .unique();
  }
});

export const save = mutation({
  args: {
    deviceId: v.string(),
    done: v.record(v.string(), v.boolean()),
    challenges: v.record(v.string(), v.boolean())
  },
  handler: async (context, input) => {
    if (input.deviceId.length > 64) throw new Error('Invalid device id');
    if (Object.keys(input.done).length > 1000 || Object.keys(input.challenges).length > 5000)
      throw new Error('Too many entries');
    const user = await currentUser(context);
    const existing =
      (user &&
        (await context.db
          .query('progress')
          .withIndex('by_user', (indexRange) => indexRange.eq('userId', user._id))
          .first())) ||
      (await context.db
        .query('progress')
        .withIndex('by_device', (indexRange) => indexRange.eq('deviceId', input.deviceId))
        .unique());
    const progressRow = { ...input, ...(user ? { userId: user._id } : {}), updatedAt: Date.now() };
    if (existing) await context.db.patch(existing._id, progressRow);
    else await context.db.insert('progress', progressRow);
  }
});
