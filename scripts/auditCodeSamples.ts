import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { compareCodeRuns } from '../convex/checks/codeRuns/check.ts';
import { listCodeSamples, toCodeRunReports } from '../convex/checks/codeRuns/reports.ts';
import { listRunnableCodeBlocks } from '../convex/checks/moduleText.ts';
import { runCodeSamples } from '../convex/lib/codeSampleRunner.ts';

import type { ModulePack } from '../convex/lib/courseSchema.ts';
import type { AuditSource, ModuleToAudit, SampleFailure } from './types.ts';
import type { StoredCourse, StoredModule } from './types.ts';

const EXPORT_DIRECTORY_FLAG = '--export-dir';
const OUTPUT_BUFFER_BYTES = 512 * 1024 * 1024;
const DATA_ROW_LIMIT = 10000;

const readSource = (commandArguments: string[]): AuditSource => {
  const flagIndex = commandArguments.indexOf(EXPORT_DIRECTORY_FLAG);
  if (flagIndex === -1) return { deploymentArguments: commandArguments };
  return {
    exportDirectory: commandArguments[flagIndex + 1],
    deploymentArguments: commandArguments.filter((_, index) => index !== flagIndex && index !== flagIndex + 1)
  };
};

const parseJsonLines = <Row>(text: string): Row[] =>
  text
    .split('\n')
    .filter((line) => line.trim().startsWith('{'))
    .map((line) => JSON.parse(line) as Row);

const readTable = <Row>(table: string, source: AuditSource): Row[] => {
  if (source.exportDirectory !== undefined)
    return parseJsonLines(readFileSync(join(source.exportDirectory, table, 'documents.jsonl'), 'utf8'));
  const dataArguments = ['convex', 'data', table, '--format', 'jsonl', '--limit', String(DATA_ROW_LIMIT)];
  const printed = execFileSync('npx', [...dataArguments, ...source.deploymentArguments], {
    encoding: 'utf8',
    maxBuffer: OUTPUT_BUFFER_BYTES,
    stdio: ['ignore', 'pipe', 'inherit']
  });
  const rows = parseJsonLines<Row>(printed);
  if (rows.length >= DATA_ROW_LIMIT)
    throw new Error(
      `${table} has ${DATA_ROW_LIMIT} rows or more; run npx convex export and pass ${EXPORT_DIRECTORY_FLAG}`
    );
  return rows;
};

const isModulePack = (pack: unknown): pack is ModulePack =>
  typeof pack === 'object' &&
  pack !== null &&
  'id' in pack &&
  'sections' in pack &&
  Array.isArray(pack.sections) &&
  pack.sections.every((section: unknown) => typeof section === 'object' && section !== null && 'blocks' in section);

const listModulesToAudit = (source: AuditSource): ModuleToAudit[] => {
  const courseSlugs = new Map(readTable<StoredCourse>('courses', source).map((course) => [course._id, course.slug]));
  return readTable<StoredModule>('courseModules', source)
    .filter((stored): stored is StoredModule & { pack: ModulePack } => isModulePack(stored.pack))
    .map((stored) => ({
      courseSlug: courseSlugs.get(stored.courseId) ?? stored.courseId,
      moduleNumber: stored.n,
      pack: stored.pack
    }))
    .sort((left, right) => left.courseSlug.localeCompare(right.courseSlug) || left.moduleNumber - right.moduleNumber);
};

const auditModule = async ({ courseSlug, moduleNumber, pack }: ModuleToAudit): Promise<SampleFailure[]> => {
  const blocks = listRunnableCodeBlocks(pack);
  if (blocks.length === 0) return [];
  const reports = toCodeRunReports(blocks, await runCodeSamples(listCodeSamples(blocks)));
  const raisingPlaces = new Set(
    blocks.filter((_, index) => reports[index].error !== undefined).map((block) => block.where)
  );
  return compareCodeRuns(pack, reports).problems.map((problem) => ({
    courseSlug,
    moduleNumber,
    moduleID: pack.id,
    where: problem.where,
    message: problem.message,
    shouldBlockPublishing: raisingPlaces.has(problem.where)
  }));
};

const describeFailure = (failure: SampleFailure): string =>
  `${failure.shouldBlockPublishing ? 'RAISES' : 'OUTPUT'}  ${failure.courseSlug} module ${failure.moduleNumber} (${failure.moduleID}) ${failure.where}: ${failure.message}`;

const auditCodeSamples = async (source: AuditSource): Promise<number> => {
  const modules = listModulesToAudit(source);
  const failures: SampleFailure[] = [];
  let blockCount = 0;
  for (const moduleToAudit of modules) {
    blockCount += listRunnableCodeBlocks(moduleToAudit.pack).length;
    const moduleFailures = await auditModule(moduleToAudit);
    for (const failure of moduleFailures) console.log(describeFailure(failure));
    failures.push(...moduleFailures);
  }
  const raising = failures.filter((failure) => failure.shouldBlockPublishing).length;
  console.log(
    `${modules.length} modules, ${blockCount} runnable code blocks, ${raising} raise in the browser runtime, ${failures.length - raising} print something other than their expectedOutput`
  );
  return failures.length === 0 ? 0 : 1;
};

process.exitCode = await auditCodeSamples(readSource(process.argv.slice(2)));
