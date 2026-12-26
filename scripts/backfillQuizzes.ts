import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { ConvexHttpClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';
import { z } from 'zod';

import { ModuleQuizQuestion } from '../convex/lib/courseSchema.ts';
import { isModulePack, readTable } from './courseTables.ts';
import { listQuizNotes, nameQuizFile } from './quizBackfill.ts';

import type { ModulePack } from '../convex/lib/courseSchema.ts';
import type { PackReplacement } from '../convex/lib/types.ts';
import type { AdminAuthClient, AuditSource, ModuleToBackfill, StoredCourse, StoredModule } from './types.ts';

const FROM_EXPORT_FLAG = '--from-export';
const QUIZ_DIRECTORY_FLAG = '--quiz-dir';
const WRITE_FLAG = '--write';

const replaceModulePack = makeFunctionReference<'mutation'>('coursePackEdits:replaceModulePack');

const readFlagValue = (commandArguments: string[], flag: string): string | undefined => {
  const flagIndex = commandArguments.indexOf(flag);
  return flagIndex === -1 ? undefined : commandArguments[flagIndex + 1];
};

const connectToDeployment = (): ConvexHttpClient => {
  const deploymentURL = process.env.CONVEX_URL;
  const deployKey = process.env.CONVEX_DEPLOY_KEY;
  if (deploymentURL === undefined || deployKey === undefined)
    throw new Error(`Set CONVEX_URL and CONVEX_DEPLOY_KEY to use ${WRITE_FLAG}`);
  const client = new ConvexHttpClient(deploymentURL);
  (client as unknown as AdminAuthClient).setAdminAuth(deployKey);
  return client;
};

const listCourseModules = (source: AuditSource): Map<string, ModuleToBackfill[]> => {
  const slugs = new Map(readTable<StoredCourse>('courses', source).map((course) => [course._id, course.slug]));
  const modulesBySlug = new Map<string, ModuleToBackfill[]>();
  for (const stored of readTable<StoredModule>('courseModules', source)) {
    const slug = slugs.get(stored.courseId);
    if (slug === undefined || stored.status !== 'ready' || !isModulePack(stored.pack)) continue;
    const courseModules = modulesBySlug.get(slug) ?? [];
    courseModules.push({ courseId: stored.courseId, moduleNumber: stored.n, pack: stored.pack });
    modulesBySlug.set(slug, courseModules);
  }
  return modulesBySlug;
};

const addWrittenQuiz = (quizDirectory: string, slug: string, stored: ModuleToBackfill): ModuleToBackfill => {
  const quizPath = join(quizDirectory, nameQuizFile(slug, stored.moduleNumber));
  if (stored.pack.quiz !== undefined || !existsSync(quizPath)) return stored;
  const quiz = z.array(ModuleQuizQuestion).parse(JSON.parse(readFileSync(quizPath, 'utf8')));
  return { ...stored, pack: { ...stored.pack, quiz } satisfies ModulePack };
};

const writeModule = async (client: ConvexHttpClient, stored: ModuleToBackfill): Promise<string> => {
  const replacement: PackReplacement = await client.mutation(replaceModulePack, {
    courseId: stored.courseId,
    moduleNumber: stored.moduleNumber,
    pack: stored.pack
  });
  return replacement.status;
};

const backfillQuizzes = async (commandArguments: string[]): Promise<number> => {
  const quizDirectory = readFlagValue(commandArguments, QUIZ_DIRECTORY_FLAG);
  const exportDirectory = readFlagValue(commandArguments, FROM_EXPORT_FLAG);
  const shouldWrite = commandArguments.includes(WRITE_FLAG);
  if (quizDirectory === undefined) throw new Error(`Pass ${QUIZ_DIRECTORY_FLAG} with the written questions`);
  if (exportDirectory !== undefined && shouldWrite)
    throw new Error(`${FROM_EXPORT_FLAG} reads a copy, so it cannot be used with ${WRITE_FLAG}`);
  const readyToWrite: ModuleToBackfill[] = [];
  let failedCount = 0;
  const courses = listCourseModules({ exportDirectory, deploymentArguments: [] });
  for (const [slug, storedModules] of courses) {
    const courseModules = storedModules.map((stored) => addWrittenQuiz(quizDirectory, slug, stored));
    for (const [index, courseModule] of courseModules.entries()) {
      if (storedModules[index].pack.quiz !== undefined) continue;
      const notes = await listQuizNotes(courseModule, courseModules);
      if (notes.length === 0) readyToWrite.push(courseModule);
      else failedCount += 1;
      const outcome = notes.length === 0 ? `${courseModule.pack.quiz?.length} questions pass` : notes.join('\n  ');
      console.log(`${slug} module ${courseModule.moduleNumber}: ${outcome}`);
    }
  }
  console.log(`${readyToWrite.length} modules pass, ${failedCount} do not`);
  if (failedCount > 0 || !shouldWrite) return failedCount > 0 ? 1 : 0;
  const client = connectToDeployment();
  for (const courseModule of readyToWrite)
    console.log(`${courseModule.pack.id}: ${await writeModule(client, courseModule)}`);
  return 0;
};

process.exitCode = await backfillQuizzes(process.argv.slice(2));
