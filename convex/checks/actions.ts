import { v } from 'convex/values';

import { internal } from '../_generated/api';
import { internalAction } from '../_generated/server';
import { readErrorMessage } from '../lib/runnerOutput';
import { listCodeSamples, toCodeRunReports } from './codeRuns/reports';
import { listRunnableCodeBlocks } from './moduleText';
import { decideModuleFate, runChecks, STAGE_ORDER } from './runner';
import { CheckRequest } from './validators';

import type { ActionCtx } from '../_generated/server';
import type { ModulePack } from '../lib/courseSchema';
import type { CheckStage } from './types';
import type { CodeRunReport } from './submissionSchema';

async function runInBrowserRuntime(context: ActionCtx, pack: ModulePack): Promise<CodeRunReport[]> {
  const blocks = listRunnableCodeBlocks(pack);
  if (blocks.length === 0) return [];
  try {
    const runs = await context.runAction(internal.checks.browserRuntime.runCodeBlocks, {
      samples: listCodeSamples(blocks)
    });
    return toCodeRunReports(blocks, runs);
  } catch (error) {
    const message = `the browser runtime did not run it: ${readErrorMessage(error)}`;
    return blocks.map((block) => ({ block: block.position, stdout: '', error: message }));
  }
}

const shouldRunCode = (stages: CheckStage[] | undefined) => (stages ?? STAGE_ORDER).includes('code');

export const runModuleChecks = internalAction({
  args: { request: v.any() },
  handler: async (context, { request }) => {
    const parsed = CheckRequest.safeParse(request);
    if (!parsed.success)
      return { data: null, message: `the check request does not match the schema: ${parsed.error.message}` };
    const { attempt, stages, ...input } = parsed.data;
    const codeRunsInBrowserRuntime = shouldRunCode(stages) ? await runInBrowserRuntime(context, input.pack) : undefined;
    const run = await runChecks({ ...input, codeRunsInBrowserRuntime }, { stages });
    const verdict = decideModuleFate({ checkResults: run.results, attempt });
    return {
      data: { ...run, attempt, verdict },
      message: `module ${input.pack.id} attempt ${attempt}: ${verdict.kind}`
    };
  }
});
