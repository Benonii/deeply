import { v } from 'convex/values';

import { internal } from '../_generated/api';
import { internalAction } from '../_generated/server';
import { listCodeLogicVersions } from '../lib/codeVersions';
import { readErrorMessage } from '../lib/runnerOutput';
import { listCodeSamples, toCodeRunReports } from './codeRuns/reports';
import { diagramHelpsCheck } from './diagramHelps/check';
import { judgeModuleDiagrams } from './diagramHelps/judge';
import { askJudgeModel } from './diagramHelps/model';
import { listRunnableCodeBlocks } from './moduleText';
import { CHECK_REGISTRY } from './registry';
import { decideModuleFate, runChecks, STAGE_ORDER } from './runner';
import { CheckRequest } from './validators';

import type { ActionCtx } from '../_generated/server';
import type { ModulePack } from '../lib/courseSchema';
import type { CodeLogicTrace } from '../lib/types';
import type { CheckStage } from './types';
import type { CodeRunReport } from './submissionSchema';

const EMPTY_TRACE = { stepPrints: [], events: [], holds: [], dataParties: [], statements: [], definitions: [] };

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

export async function traceInBrowserRuntime(context: ActionCtx, pack: ModulePack): Promise<CodeLogicTrace[]> {
  const versions = listCodeLogicVersions(pack);
  if (versions.length === 0) return [];
  try {
    return await context.runAction(internal.checks.browserRuntime.traceCodeLogicSteps, { pack });
  } catch (error) {
    const message = `the browser runtime did not trace it: ${readErrorMessage(error)}`;
    return versions.map(({ block, language }) => ({ ...EMPTY_TRACE, block, language, error: message }));
  }
}

const shouldRunCode = (stages: CheckStage[] | undefined) => (stages ?? STAGE_ORDER).includes('code');

const shouldJudgeDiagrams = (stages: CheckStage[] | undefined) =>
  (stages ?? STAGE_ORDER).includes(diagramHelpsCheck.stage) &&
  CHECK_REGISTRY.some(({ check, mode }) => check.checkId === diagramHelpsCheck.checkId && mode !== 'off');

export const runModuleChecks = internalAction({
  args: { request: v.any() },
  handler: async (context, { request }) => {
    const parsed = CheckRequest.safeParse(request);
    if (!parsed.success)
      return { data: null, message: `the check request does not match the schema: ${parsed.error.message}` };
    const { attempt, stages, ...input } = parsed.data;
    const isRunningCode = shouldRunCode(stages);
    const codeRunsInBrowserRuntime = isRunningCode ? await runInBrowserRuntime(context, input.pack) : undefined;
    const codeLogicTraces = isRunningCode ? await traceInBrowserRuntime(context, input.pack) : undefined;
    const diagramJudgments = shouldJudgeDiagrams(stages)
      ? await judgeModuleDiagrams(input.pack, (prompt) => askJudgeModel(prompt))
      : undefined;
    const run = await runChecks({ ...input, codeRunsInBrowserRuntime, codeLogicTraces, diagramJudgments }, { stages });
    const verdict = decideModuleFate({ checkResults: run.results, attempt });
    return {
      data: { ...run, attempt, verdict },
      message: `module ${input.pack.id} attempt ${attempt}: ${verdict.kind}`
    };
  }
});
