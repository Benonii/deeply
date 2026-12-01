import { pythonGeneratorsCourse } from './fixtures/pythonGenerators';
import { pythonGeneratorsMap } from './fixtures/pythonGeneratorsMap';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';

export const PARENT_SLUG = 'python-generators';

export const PARENT_LEARNER_COURSE_ID = `g-${PARENT_SLUG}`;

export const PARENT_ANCHOR = {
  moduleId: 'iterator-protocol',
  sectionId: 'running-out',
  quote: 'The iterator raises StopIteration when the stream runs out.'
};

export async function seedParentCourse(context: MutationCtx, ownerId: string) {
  const courseId = await context.db.insert('courses', {
    slug: PARENT_SLUG,
    ownerId,
    topic: 'Python generators',
    kind: 'concept',
    status: 'ready',
    meta: { schemaVersion: 2, kind: 'concept', title: pythonGeneratorsCourse.pack.title, challenges: [] }
  });
  for (const pack of pythonGeneratorsCourse.pack.modules)
    await context.db.insert('courseModules', {
      courseId,
      n: pack.n,
      status: 'ready',
      outline: { id: pack.id, title: pack.title, summary: pack.summary },
      pack,
      attempts: 1
    });
  const requestId = await context.db.insert('courseRequests', {
    ownerId,
    topic: 'Python generators',
    status: 'published',
    stepsDone: [],
    origin: 'claude',
    courseId,
    updatedAt: 1
  });
  await context.db.insert('courseBuilds', { requestId, map: pythonGeneratorsMap, updatedAt: 1 });
  const chatId: Id<'chats'> = await context.db.insert('chats', {
    ownerId,
    title: 'Python generators',
    courseId: PARENT_SLUG,
    updatedAt: 1
  });
  return { chatId, courseId };
}

export function insertMastery(context: MutationCtx, userId: string, courseId: string, conceptId: string) {
  return context.db.insert('mastery', {
    deviceId: 'device-live',
    card: {} as Doc<'mastery'>['card'],
    userId,
    courseId,
    conceptId,
    lastResult: 'pass',
    attempts: 2,
    correct: 2,
    updatedAt: 1
  });
}

export function insertTextMessage(
  context: MutationCtx,
  chatId: Id<'chats'>,
  role: 'user' | 'assistant',
  text: string,
  createdAt: number
) {
  return context.db.insert('chatMessages', { chatId, role, parts: [{ type: 'text', text }], createdAt });
}
