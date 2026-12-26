import { readCourseBySlug } from './chatCourses';
import { deleteCourseSearchRows } from './courseSearch/indexing';
import { readGeneratedLearnerCourseId } from './lib/courseCards';
import { deleteCoursePDF } from './pdf/files';

import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx } from './_generated/server';

async function readOwnedRequest(context: MutationCtx, chat: Doc<'chats'>): Promise<Doc<'courseRequests'> | null> {
  const request = chat.requestId ? await context.db.get(chat.requestId) : null;
  return request?.ownerId === chat.ownerId ? request : null;
}

async function readOwnedCourse(
  context: MutationCtx,
  chat: Doc<'chats'>,
  request: Doc<'courseRequests'> | null
): Promise<Doc<'courses'> | null> {
  const requestCourse = request?.courseId ? await context.db.get(request.courseId) : null;
  const course = requestCourse ?? (chat.courseId ? await readCourseBySlug(context, chat.courseId) : null);
  return course?.ownerId === chat.ownerId ? course : null;
}

async function deleteRequest(context: MutationCtx, requestId: Id<'courseRequests'>): Promise<void> {
  const builds = await context.db
    .query('courseBuilds')
    .withIndex('by_request', (indexRange) => indexRange.eq('requestId', requestId))
    .collect();
  const checkRuns = await context.db
    .query('checkRuns')
    .withIndex('by_module_attempt', (indexRange) => indexRange.eq('requestId', requestId))
    .collect();
  for (const row of [...builds, ...checkRuns]) await context.db.delete(row._id);
  await context.db.delete(requestId);
}

async function deleteCourseRequests(context: MutationCtx, course: Doc<'courses'>): Promise<void> {
  const requests = await context.db
    .query('courseRequests')
    .withIndex('by_course', (indexRange) => indexRange.eq('courseId', course._id))
    .collect();
  for (const request of requests) {
    if (request.ownerId === course.ownerId) await deleteRequest(context, request._id);
  }
}

async function listLearnerRows(context: MutationCtx, userId: string, courseId: string) {
  const mastery = await context.db
    .query('mastery')
    .withIndex('by_user', (indexRange) => indexRange.eq('userId', userId).eq('courseId', courseId))
    .collect();
  const activity = await context.db
    .query('conceptActivity')
    .withIndex('by_user', (indexRange) => indexRange.eq('userId', userId).eq('courseId', courseId))
    .collect();
  const answers = await context.db
    .query('quickCheckAnswers')
    .withIndex('by_user', (indexRange) => indexRange.eq('userId', userId).eq('courseId', courseId))
    .collect();
  const asks = await context.db
    .query('asks')
    .withIndex('by_user_module', (indexRange) => indexRange.eq('userId', userId).eq('courseId', courseId))
    .collect();
  return [...mastery, ...activity, ...answers, ...asks];
}

async function deleteLearnerRows(context: MutationCtx, userId: string, courseId: string): Promise<void> {
  for (const row of await listLearnerRows(context, userId, courseId)) await context.db.delete(row._id);
}

function dropCourseKeys(record: Record<string, boolean>, courseId: string): Record<string, boolean> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => !key.startsWith(`${courseId}:`)));
}

async function deleteCourseProgress(context: MutationCtx, userId: string, courseId: string): Promise<void> {
  const rows = await context.db
    .query('progress')
    .withIndex('by_user', (indexRange) => indexRange.eq('userId', userId))
    .collect();
  for (const row of rows) {
    await context.db.patch(row._id, {
      done: dropCourseKeys(row.done, courseId),
      challenges: dropCourseKeys(row.challenges, courseId)
    });
  }
}

async function deleteCourseRows(context: MutationCtx, course: Doc<'courses'>): Promise<void> {
  const courseModules = await context.db
    .query('courseModules')
    .withIndex('by_course', (indexRange) => indexRange.eq('courseId', course._id))
    .collect();
  const events = await context.db
    .query('generationEvents')
    .withIndex('by_course', (indexRange) => indexRange.eq('courseId', course._id))
    .collect();
  const edits = await context.db
    .query('courseEdits')
    .withIndex('by_course_module', (indexRange) => indexRange.eq('courseId', course._id))
    .collect();
  for (const row of [...courseModules, ...events, ...edits]) await context.db.delete(row._id);
  await deleteCourseSearchRows(context, readGeneratedLearnerCourseId(course.slug));
  if (course.context) await context.storage.delete(course.context);
  await deleteCoursePDF(context, course._id);
  await context.db.delete(course._id);
}

export async function removeChatCourse(context: MutationCtx, chat: Doc<'chats'>): Promise<string | null> {
  const request = await readOwnedRequest(context, chat);
  const course = await readOwnedCourse(context, chat, request);
  if (request) await deleteRequest(context, request._id);
  if (!course) return null;
  const learnerCourseId = readGeneratedLearnerCourseId(course.slug);
  await deleteCourseRequests(context, course);
  await deleteLearnerRows(context, chat.ownerId, learnerCourseId);
  await deleteCourseProgress(context, chat.ownerId, learnerCourseId);
  await deleteCourseRows(context, course);
  return learnerCourseId;
}
