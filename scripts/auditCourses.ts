import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { listCodeSamples, toCodeRunReports } from '../convex/checks/codeRuns/reports.ts';
import { listRunnableCodeBlocks } from '../convex/checks/moduleText.ts';
import { CHECK_REGISTRY } from '../convex/checks/registry.ts';
import { runChecks } from '../convex/checks/runner.ts';
import { runCodeSamples } from '../convex/lib/codeSampleRunner.ts';
import { ConceptMap } from '../convex/lib/conceptMapSchema.ts';
import { ModulePack } from '../convex/lib/courseSchema.ts';
import { pythonGeneratorsCourse } from '../convex/lib/fixtures/pythonGenerators.ts';
import { listGlossaryTerms } from '../convex/mcp/moduleBrief.ts';
import { RETIRED_COURSES } from '../convex/lib/retiredCourses/index.ts';
import { isModulePack, readSource, readTable } from './courseTables.ts';

import type { CheckID } from '../convex/checks/types.ts';
import type { CoursePack } from '../convex/lib/courseSchema.ts';
import type { AuditCheckID, AuditOptions, CourseToAudit, FailedCheck, ModuleAudit } from './types.ts';
import type { StoredBuild, StoredCourse, StoredModule, StoredRequest } from './types.ts';

const FIXES_DIRECTORY_FLAG = '--fixes-dir';
const JSON_OUTPUT_FLAG = '--json-out';
const GENERATED_ONLY_FLAG = '--generated-only';
const PACK_SCHEMA_CHECK: AuditCheckID = 'pack-schema';
const CHECKS_WITHOUT_MAP: CheckID[] = ['code-runs', 'quiz-placement'];

const readFlagValue = (commandArguments: string[], flag: string): string | undefined => {
  const flagIndex = commandArguments.indexOf(flag);
  return flagIndex === -1 ? undefined : commandArguments[flagIndex + 1];
};

const withoutFlags = (commandArguments: string[], valueFlags: string[], switchFlags: string[]): string[] =>
  commandArguments.filter(
    (argument, index) =>
      !valueFlags.includes(argument) &&
      !valueFlags.includes(commandArguments[index - 1]) &&
      !switchFlags.includes(argument)
  );

const readOptions = (commandArguments: string[]): AuditOptions => ({
  source: readSource(withoutFlags(commandArguments, [FIXES_DIRECTORY_FLAG, JSON_OUTPUT_FLAG], [GENERATED_ONLY_FLAG])),
  fixesDirectory: readFlagValue(commandArguments, FIXES_DIRECTORY_FLAG),
  jsonOutput: readFlagValue(commandArguments, JSON_OUTPUT_FLAG),
  includesBuiltins: !commandArguments.includes(GENERATED_ONLY_FLAG)
});

const fixFileName = (courseSlug: string, moduleNumber: number): string => `${courseSlug}-module-${moduleNumber}.json`;

const readFixedPack = (options: AuditOptions, courseSlug: string, moduleNumber: number): unknown => {
  if (options.fixesDirectory === undefined) return undefined;
  const path = join(options.fixesDirectory, fixFileName(courseSlug, moduleNumber));
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : undefined;
};

const readCourseTitle = (course: StoredCourse): string => {
  const meta = course.meta;
  if (typeof meta === 'object' && meta !== null && 'title' in meta && typeof meta.title === 'string') return meta.title;
  return course.topic ?? course.slug;
};

const listGeneratedCourses = (options: AuditOptions): CourseToAudit[] => {
  const { source } = options;
  const requests = readTable<StoredRequest>('courseRequests', source);
  const builds = readTable<StoredBuild>('courseBuilds', source);
  const storedModules = readTable<StoredModule>('courseModules', source);
  return readTable<StoredCourse>('courses', source)
    .map((course) => {
      const request = requests.find((candidate) => candidate.courseId === course._id);
      const build = builds.find((candidate) => request !== undefined && candidate.requestId === request._id);
      const parsedMap = ConceptMap.safeParse(build?.map);
      const modules = storedModules
        .filter((stored) => stored.courseId === course._id && stored.status === 'ready')
        .sort((left, right) => left.n - right.n)
        .flatMap((stored) => {
          const pack = readFixedPack(options, course.slug, stored.n) ?? stored.pack;
          return isModulePack(pack) ? [{ courseSlug: course.slug, moduleNumber: stored.n, pack }] : [];
        });
      return {
        slug: course.slug,
        title: readCourseTitle(course),
        origin: 'generated' as const,
        map: parsedMap.success ? parsedMap.data : null,
        modules
      };
    })
    .sort((left, right) => left.slug.localeCompare(right.slug));
};

const toBuiltinCourse = (pack: CoursePack, map: ConceptMap | null): CourseToAudit => ({
  slug: pack.id,
  title: pack.title,
  origin: 'builtin',
  map,
  modules: pack.modules.map((modulePack, index) => ({
    courseSlug: pack.id,
    moduleNumber: index + 1,
    pack: modulePack
  }))
});

const listBuiltinCourses = (): CourseToAudit[] => [
  ...RETIRED_COURSES.map((retiredCourse) => toBuiltinCourse(retiredCourse.pack, retiredCourse.map)),
  toBuiltinCourse(pythonGeneratorsCourse.pack, pythonGeneratorsCourse.map)
];

const EMPTY_MAP: ConceptMap = {
  schemaVersion: 2,
  goal: { text: '', conceptIds: [] },
  concepts: [],
  edges: [],
  modules: [],
  sources: []
};

const checkPackSchema = (pack: unknown): FailedCheck[] => {
  const parsed = ModulePack.safeParse(pack);
  if (parsed.success) return [];
  return [
    {
      checkId: PACK_SCHEMA_CHECK,
      mode: 'on',
      problems: parsed.error.issues.map((issue) => ({ where: issue.path.join('.'), message: issue.message })),
      fixNote: 'the pack does not match the module pack schema'
    }
  ];
};

const auditModule = async (course: CourseToAudit, moduleIndex: number): Promise<ModuleAudit> => {
  const { pack, moduleNumber } = course.modules[moduleIndex];
  const map = course.map ?? EMPTY_MAP;
  const registry =
    course.map === null
      ? CHECK_REGISTRY.filter((registration) => CHECKS_WITHOUT_MAP.includes(registration.check.checkId))
      : CHECK_REGISTRY;
  const earlierModules = course.modules.slice(0, moduleIndex).map((earlier) => ({
    plan: map.modules.find((plan) => plan.id === earlier.pack.id) ?? map.modules[0],
    pack: earlier.pack
  }));
  const blocks = listRunnableCodeBlocks(pack);
  const codeRunsInBrowserRuntime = toCodeRunReports(blocks, await runCodeSamples(listCodeSamples(blocks)));
  const run = await runChecks(
    {
      pack,
      map,
      termsTaughtEarlier: course.map === null ? [] : listGlossaryTerms(earlierModules),
      otherModules: course.modules.filter((other) => other.pack.id !== pack.id).map((other) => other.pack),
      codeRunsInBrowserRuntime
    },
    { registry, stages: ['code'] }
  );
  const failures: FailedCheck[] = [
    ...checkPackSchema(pack),
    ...run.results
      .filter((checkResult) => !checkResult.pass)
      .map(({ checkId, mode, problems, fixNote }) => ({ checkId, mode, problems, fixNote }))
  ];
  return {
    courseSlug: course.slug,
    courseTitle: course.title,
    origin: course.origin,
    moduleNumber,
    moduleID: pack.id,
    moduleTitle: pack.title,
    checksRun: [PACK_SCHEMA_CHECK, ...run.results.map((checkResult) => checkResult.checkId)],
    failures
  };
};

const describeModuleAudit = (audit: ModuleAudit): string[] =>
  audit.failures.flatMap((failure) =>
    failure.problems.map(
      (problem) =>
        `${failure.mode === 'on' ? 'FAIL  ' : 'SHADOW'}  ${audit.courseSlug} module ${audit.moduleNumber} (${audit.moduleID}) ${failure.checkId} ${problem.where}: ${problem.message}`
    )
  );

const countFailuresByCheck = (audits: ModuleAudit[]): Map<AuditCheckID, number> => {
  const counts = new Map<AuditCheckID, number>();
  for (const audit of audits)
    for (const failure of audit.failures) counts.set(failure.checkId, (counts.get(failure.checkId) ?? 0) + 1);
  return counts;
};

const auditCourses = async (options: AuditOptions): Promise<number> => {
  const courses = [...listGeneratedCourses(options), ...(options.includesBuiltins ? listBuiltinCourses() : [])];
  const audits: ModuleAudit[] = [];
  for (const course of courses)
    for (const moduleIndex of course.modules.keys()) {
      const audit = await auditModule(course, moduleIndex);
      for (const line of describeModuleAudit(audit)) console.log(line);
      audits.push(audit);
    }
  if (options.jsonOutput !== undefined) writeFileSync(options.jsonOutput, `${JSON.stringify(audits, null, 2)}\n`);
  const failingModules = audits.filter((audit) => audit.failures.some((failure) => failure.mode === 'on'));
  console.log(
    `${courses.length} courses, ${audits.length} modules, ${failingModules.length} modules fail a check that is on`
  );
  for (const [checkId, count] of countFailuresByCheck(audits)) console.log(`  ${checkId}: ${count} modules`);
  return failingModules.length === 0 ? 0 : 1;
};

process.exitCode = await auditCourses(readOptions(process.argv.slice(2)));
