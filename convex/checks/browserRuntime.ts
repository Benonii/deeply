'use node';

import { v } from 'convex/values';

import { internalAction } from '../_generated/server';
import { runCodeSamples } from '../lib/codeSampleRunner';
import { traceCodeLogic } from '../lib/codeLogicTrace';
import { ModulePack } from '../lib/courseSchema';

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

export const traceCodeLogicSteps = internalAction({
  args: { pack: v.any() },
  handler: (_context, { pack }) => traceCodeLogic(ModulePack.parse(pack))
});
