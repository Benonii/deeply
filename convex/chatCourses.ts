import { countPassedConcepts } from './lib/chats';
import { readCourseModuleProgress, readCourseStatus, readGeneratedLearnerCourseId } from './lib/courseCards';
import { toRequestCard } from './lib/courseCards';

import type { Doc } from './_generated/dataModel';
import type { QueryCtx } from './_generated/server';
import type { ChatCourseState } from './lib/types';

const BUILTIN_COURSE_STATE: ChatCourseState = {
  kind: 'builtin',
  status: { kind: 'ready' },
  modules: null,
  conceptsPassed: 0
};

export function readCourseBySlug(context: QueryCtx, slug: string): Promise<Doc<'courses'> | null> {
  return context.db
    .query('courses')
    .withIndex('by_slug', (indexRange) => indexRange.eq('slug', slug))
    .first();
}

async function readConceptsPassed(context: QueryCtx, ownerId: string, course: Doc<'courses'>): Promise<number> {
  const rows = await context.db
    .query('mastery')
    .withIndex('by_user', (indexRange) =>
      indexRange.eq('userId', ownerId).eq('courseId', readGeneratedLearnerCourseId(course.slug))
    )
    .collect();
  return countPassedConcepts(rows);
}

async function readRequestState(
  context: QueryCtx,
  ownerId: string,
  request: Doc<'courseRequests'>
): Promise<ChatCourseState> {
  const course = request.courseId ? await context.db.get(request.courseId) : null;
  const modules = course ? await readCourseModuleProgress(context, course._id) : null;
  return {
    kind: 'generated',
    status: toRequestCard(request, course, modules).status,
    modules,
    conceptsPassed: course ? await readConceptsPassed(context, ownerId, course) : 0
  };
}

async function readCourseState(context: QueryCtx, ownerId: string, course: Doc<'courses'>): Promise<ChatCourseState> {
  return {
    kind: 'generated',
    status: readCourseStatus(course),
    modules: await readCourseModuleProgress(context, course._id),
    conceptsPassed: await readConceptsPassed(context, ownerId, course)
  };
}

export async function readChatCourseState(context: QueryCtx, chat: Doc<'chats'>): Promise<ChatCourseState | null> {
  const request = chat.requestId ? await context.db.get(chat.requestId) : null;
  if (request?.ownerId === chat.ownerId) return readRequestState(context, chat.ownerId, request);
  if (!chat.courseId) return null;
  const course = await readCourseBySlug(context, chat.courseId);
  if (course?.ownerId !== chat.ownerId) return BUILTIN_COURSE_STATE;
  return readCourseState(context, chat.ownerId, course);
}

export async function readLearnerCourseId(context: QueryCtx, courseId: string): Promise<string> {
  const course = await readCourseBySlug(context, courseId);
  return course ? readGeneratedLearnerCourseId(course.slug) : courseId;
}

export async function readLearnerCourseIdForChat(context: QueryCtx, chat: Doc<'chats'>): Promise<string | null> {
  return chat.courseId ? readLearnerCourseId(context, chat.courseId) : null;
}
