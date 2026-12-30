import { getFunctionName } from 'convex/server';

import { runModuleChecks } from '../checks/actions';
import { runCodeSamples } from '../lib/codeSampleRunner';
import { traceCodeLogic } from '../lib/codeLogicTrace';
import { pythonGeneratorsMap } from '../lib/fixtures/pythonGeneratorsMap';
import { iteratorProtocolModule, writingGeneratorsModule } from '../lib/fixtures/pythonGeneratorsModules';
import { createMemoryDatabase } from '../lib/memoryDatabase.fixture';
import { readEditTarget, saveCourseEdit } from './editRows';

import type { FunctionReference } from 'convex/server';
import type { Id } from '../_generated/dataModel';
import type { ActionCtx } from '../_generated/server';
import type { ModulePack } from '../lib/courseSchema';
import type { CodeSample } from '../lib/types';

export const COURSE_OWNER = 'user-course-owner';

export const COURSE_SLUG = 'python-generators';

export const LEARNER_COURSE_ID = `g-${COURSE_SLUG}`;

type ModuleChecksHandler = (context: ActionCtx, input: { request: unknown }) => Promise<unknown>;

const FIXTURE_MODULES = [iteratorProtocolModule, writingGeneratorsModule];

export async function seedEditableCourse(modules: ModulePack[] = FIXTURE_MODULES) {
  const memory = createMemoryDatabase();
  const { db } = memory.context;
  const courseId = (await db.insert('courses', {
    slug: COURSE_SLUG,
    ownerId: COURSE_OWNER,
    topic: 'Python generators',
    kind: 'concept',
    status: 'ready'
  })) as Id<'courses'>;
  const requestId = await db.insert('courseRequests', {
    ownerId: COURSE_OWNER,
    courseId,
    topic: 'Python generators',
    origin: 'chat',
    status: 'published',
    stepsDone: [],
    updatedAt: 1
  });
  await db.insert('courseBuilds', { requestId, map: pythonGeneratorsMap, updatedAt: 1 });
  for (const pack of modules)
    await db.insert('courseModules', { courseId, n: pack.n, status: 'ready', outline: { id: pack.id }, pack });
  return { ...memory, courseId };
}

export type SeededCourse = Awaited<ReturnType<typeof seedEditableCourse>>;

function runFixtureAction(name: string, input: Record<string, unknown>, actionContext: ActionCtx) {
  if (name === 'checks/browserRuntime:runCodeBlocks') return runCodeSamples(input.samples as CodeSample[]);
  if (name === 'checks/browserRuntime:traceCodeLogicSteps') return traceCodeLogic(input.pack as ModulePack);
  const handler = (runModuleChecks as unknown as { _handler: ModuleChecksHandler })._handler;
  return handler(actionContext, input as { request: unknown });
}

export function createEditActionContext({ context }: SeededCourse): ActionCtx {
  const actionContext = {
    runQuery: (reference: FunctionReference<'query'>, input: { ownerId: string; learnerCourseId: string }) => {
      if (getFunctionName(reference) !== 'edits/rows:readTarget') throw new Error('unexpected query');
      return readEditTarget(context, input.ownerId, input.learnerCourseId);
    },
    runAction: (reference: FunctionReference<'action'>, input: Record<string, unknown>) =>
      runFixtureAction(getFunctionName(reference), input, actionContext),
    runMutation: (reference: FunctionReference<'mutation'>, input: Parameters<typeof saveCourseEdit>[1]) => {
      if (getFunctionName(reference) !== 'edits/rows:save') throw new Error('unexpected mutation');
      return saveCourseEdit(context, input);
    }
  } as unknown as ActionCtx;
  return actionContext;
}
