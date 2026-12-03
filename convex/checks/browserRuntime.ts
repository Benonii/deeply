'use node';

import { v } from 'convex/values';

import { internalAction } from '../_generated/server';
import { runCodeSamples } from '../lib/codeSampleRunner';

export const runCodeBlocks = internalAction({
  args: {
    samples: v.array(
      v.object({
        language: v.union(v.literal('python'), v.literal('javascript'), v.literal('typescript')),
        code: v.string()
      })
    )
  },
  handler: (_context, { samples }) => runCodeSamples(samples)
});
