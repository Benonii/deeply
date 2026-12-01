import { v } from 'convex/values';

import { internalMutation } from './_generated/server';
import { decidePackReplacement } from './lib/modulePackReplacement';

import type { PackReplacement } from './lib/types';

export const replaceModulePack = internalMutation({
  args: { courseId: v.id('courses'), moduleNumber: v.number(), pack: v.any() },
  handler: async (context, { courseId, moduleNumber, pack }): Promise<PackReplacement> => {
    const stored = await context.db
      .query('courseModules')
      .withIndex('by_course', (indexRange) => indexRange.eq('courseId', courseId).eq('n', moduleNumber))
      .unique();
    const replacement = decidePackReplacement(stored, pack);
    if (stored !== null && replacement.status === 'replace') await context.db.patch(stored._id, { pack });
    return replacement;
  }
});
