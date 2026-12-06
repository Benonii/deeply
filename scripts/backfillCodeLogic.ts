import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { ConvexHttpClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';

import { checkCodeLogic, listCodeLogicFixNotes } from '../convex/checks/codeLogic/check.ts';
import { generateJson } from '../convex/generate/llm.ts';
import { traceCodeLogic } from '../convex/lib/codeLogicTrace.ts';
import { CodeLogic } from '../convex/lib/courseSchema.ts';
import { findMissingAPIKey } from '../convex/lib/model.ts';
import { readErrorMessage } from '../convex/lib/runnerOutput.ts';
import { buildBlockPack, buildLogicPrompt, listBlocksNeedingLogic } from './codeLogicBackfill.ts';
import { listPassingLogic, mergeBlockLogic, ONLY_BLOCK_PLACE, summarizeBackfill } from './codeLogicBackfill.ts';
import { isModulePack, readTable } from './courseTables.ts';

import type { ModulePack } from '../convex/lib/courseSchema.ts';
import type { PackReplacement } from '../convex/lib/types.ts';
import type { AdminAuthClient, BackfillOptions, BlockLogicResult, BlockNeedingLogic } from './types.ts';
import type { LogicAttempt, ModuleBackfill, ModuleToBackfill, StoredModule } from './types.ts';

const FROM_EXPORT_FLAG = '--from-export';
const COURSE_FLAG = '--course';
const OUTPUT_DIRECTORY_FLAG = '--out-dir';
const DRY_RUN_FLAG = '--dry-run';
const DEFAULT_OUTPUT_DIRECTORY = 'code-logic-backfill';
const RETRY_LIMIT = 3;

const replaceModulePack = makeFunctionReference<'mutation'>('coursePackEdits:replaceModulePack');

const readFlagValue = (commandArguments: string[], flag: string): string | undefined => {
  const flagIndex = commandArguments.indexOf(flag);
  return flagIndex === -1 ? undefined : commandArguments[flagIndex + 1];
};

const readOptions = (commandArguments: string[]): BackfillOptions => {
  const valueFlags = [FROM_EXPORT_FLAG, COURSE_FLAG, OUTPUT_DIRECTORY_FLAG];
  const deploymentArguments = commandArguments.filter(
    (argument, index) =>
      !valueFlags.includes(argument) && !valueFlags.includes(commandArguments[index - 1]) && argument !== DRY_RUN_FLAG
  );
  return {
    source: { exportDirectory: readFlagValue(commandArguments, FROM_EXPORT_FLAG), deploymentArguments },
    courseId: readFlagValue(commandArguments, COURSE_FLAG),
    isDryRun: commandArguments.includes(DRY_RUN_FLAG),
    outputDirectory: readFlagValue(commandArguments, OUTPUT_DIRECTORY_FLAG) ?? DEFAULT_OUTPUT_DIRECTORY
  };
};

const listModulesToBackfill = (options: BackfillOptions): ModuleToBackfill[] =>
  readTable<StoredModule>('courseModules', options.source)
    .filter((stored): stored is StoredModule & { pack: ModulePack } => isModulePack(stored.pack))
    .filter((stored) => stored.status === 'ready')
    .filter((stored) => options.courseId === undefined || stored.courseId === options.courseId)
    .map((stored) => ({ courseId: stored.courseId, moduleNumber: stored.n, pack: stored.pack }))
    .sort((left, right) => left.courseId.localeCompare(right.courseId) || left.moduleNumber - right.moduleNumber);

const checkBlockLogic = async (blockPack: ModulePack, logic: CodeLogic): Promise<string[]> => {
  const candidate = mergeBlockLogic(blockPack, [{ place: ONLY_BLOCK_PLACE, logic }]);
  return listCodeLogicFixNotes(checkCodeLogic(candidate, await traceCodeLogic(candidate)));
};

const generateBlockLogic = async (pack: ModulePack, needing: BlockNeedingLogic): Promise<BlockLogicResult> => {
  const { block, ...place } = needing;
  const blockPack = buildBlockPack(pack, place);
  const attempts: LogicAttempt[] = [];
  const lint = async (logic: CodeLogic) => {
    const notes = await checkBlockLogic(blockPack, logic);
    attempts.push({ logic, notes });
    return notes;
  };
  try {
    const { parsedJson } = await generateJson({
      prompt: buildLogicPrompt(block),
      schema: CodeLogic,
      lint,
      attempts: RETRY_LIMIT + 1
    });
    return { ...place, hasPassed: true, attempts: attempts.length, logic: parsedJson, problems: [] };
  } catch (error) {
    const lastAttempt = attempts.at(-1);
    const problems = lastAttempt?.notes ?? [readErrorMessage(error)];
    return { ...place, hasPassed: false, attempts: attempts.length, logic: lastAttempt?.logic, problems };
  }
};

const connectToDeployment = (): ConvexHttpClient => {
  const deploymentURL = process.env.CONVEX_URL;
  const deployKey = process.env.CONVEX_DEPLOY_KEY;
  if (deploymentURL === undefined || deployKey === undefined)
    throw new Error('Set CONVEX_URL and CONVEX_DEPLOY_KEY to write logic back, or pass --dry-run');
  const client = new ConvexHttpClient(deploymentURL);
  (client as unknown as AdminAuthClient).setAdminAuth(deployKey);
  return client;
};

const writeModule = async (client: ConvexHttpClient, backfill: ModuleBackfill): Promise<string> => {
  const replacement: PackReplacement = await client.mutation(replaceModulePack, {
    courseId: backfill.courseId,
    moduleNumber: backfill.moduleNumber,
    pack: backfill.pack
  });
  return replacement.status;
};

const saveDryRun = (options: BackfillOptions, backfill: ModuleBackfill) =>
  writeFileSync(
    join(options.outputDirectory, `${backfill.courseId}-module-${backfill.moduleNumber}.json`),
    `${JSON.stringify(backfill, null, 2)}\n`
  );

const backfillModule = async (stored: ModuleToBackfill): Promise<ModuleBackfill> => {
  const blocks = await Promise.all(
    listBlocksNeedingLogic(stored.pack).map((needing) => generateBlockLogic(stored.pack, needing))
  );
  return {
    courseId: stored.courseId,
    moduleNumber: stored.moduleNumber,
    moduleID: stored.pack.id,
    blocks,
    pack: mergeBlockLogic(stored.pack, listPassingLogic(blocks))
  };
};

const finishModule = async (options: BackfillOptions, backfill: ModuleBackfill, client?: ConvexHttpClient) => {
  if (backfill.blocks.length === 0) return;
  const passedCount = backfill.blocks.filter((block) => block.hasPassed).length;
  console.log(
    `module ${backfill.courseId}/${backfill.moduleNumber}: ${passedCount} of ${backfill.blocks.length} blocks passed`
  );
  if (options.isDryRun) return saveDryRun(options, backfill);
  if (client === undefined || !backfill.blocks.some((block) => block.hasPassed)) return;
  backfill.writeStatus = await writeModule(client, backfill);
  console.log(`module ${backfill.courseId}/${backfill.moduleNumber} written: ${backfill.writeStatus}`);
};

const backfillCodeLogic = async (options: BackfillOptions): Promise<number> => {
  const missingKeyName = findMissingAPIKey();
  if (missingKeyName !== null) throw new Error(`${missingKeyName} is not set`);
  if (options.source.exportDirectory !== undefined && !options.isDryRun)
    throw new Error(`${FROM_EXPORT_FLAG} reads a copy, so it only runs with ${DRY_RUN_FLAG}`);
  const client = options.isDryRun ? undefined : connectToDeployment();
  if (options.isDryRun) mkdirSync(options.outputDirectory, { recursive: true });
  const backfills: ModuleBackfill[] = [];
  for (const stored of listModulesToBackfill(options)) {
    const backfill = await backfillModule(stored);
    await finishModule(options, backfill, client);
    backfills.push(backfill);
  }
  const summary = summarizeBackfill(backfills);
  for (const line of summary) console.log(line);
  if (options.isDryRun) writeFileSync(join(options.outputDirectory, 'summary.txt'), `${summary.join('\n')}\n`);
  return backfills.every((backfill) => backfill.blocks.every((block) => block.hasPassed)) ? 0 : 1;
};

process.exitCode = await backfillCodeLogic(readOptions(process.argv.slice(2)));
