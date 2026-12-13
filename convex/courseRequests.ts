import { v } from 'convex/values';

import { internalMutation, internalQuery, mutation } from './_generated/server';
import { insertChat, loadChatForOwner, readOwnerId } from './chats';
import { readRequestParent } from './subCourseParents';
import { scheduleServerBuild } from './serverBuilds';
import { hasCourse } from './lib/chats';
import { courseRequestFields, normalizeTopic, readGoalProblem, readTopicProblem } from './lib/courseRequests';

import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import type { CourseRequestFields, CourseRequestPlacement, CourseRequestView } from './lib/types';
import type { CourseRequestParent, RequestBriefView, StartOfferedCourseOutcome } from './lib/types';

const LIST_LIMIT = 25;

export async function loadRequestForOwner(
  context: QueryCtx,
  ownerId: string,
  requestId: string
): Promise<Doc<'courseRequests'> | null> {
  const id = context.db.normalizeId('courseRequests', requestId);
  if (!id) return null;
  const request = await context.db.get(id);
  return request && request.ownerId === ownerId ? request : null;
}

async function readRequestBrief(context: QueryCtx, request: Doc<'courseRequests'>): Promise<RequestBriefView | null> {
  const brief = request.briefId ? await context.db.get(request.briefId) : null;
  if (brief?.ownerId !== request.ownerId) return null;
  return { title: brief.title, sources: brief.sources };
}

export async function toCourseRequestView(
  context: QueryCtx,
  request: Doc<'courseRequests'>
): Promise<CourseRequestView> {
  return {
    id: request._id,
    topic: request.topic,
    goal: request.goal ?? null,
    status: request.status,
    stepsDone: request.stepsDone,
    origin: request.origin,
    courseId: request.courseId ?? null,
    error: request.error ?? null,
    createdAt: request._creationTime,
    updatedAt: request.updatedAt,
    parent: await readRequestParent(context, request),
    isServerBuilt: request.isServerBuilt === true,
    brief: await readRequestBrief(context, request)
  };
}

export const listForOwner = internalQuery({
  args: { ownerId: v.string() },
  handler: async (context, { ownerId }): Promise<CourseRequestView[]> => {
    const rows = await context.db
      .query('courseRequests')
      .withIndex('by_owner', (indexRange) => indexRange.eq('ownerId', ownerId))
      .order('desc')
      .take(LIST_LIMIT);
    return Promise.all(rows.map((row) => toCourseRequestView(context, row)));
  }
});

export const getForOwner = internalQuery({
  args: { ownerId: v.string(), requestId: v.string() },
  handler: async (context, { ownerId, requestId }): Promise<CourseRequestView | null> => {
    const request = await loadRequestForOwner(context, ownerId, requestId);
    return request ? toCourseRequestView(context, request) : null;
  }
});

export async function insertRequest(
  context: MutationCtx,
  fields: CourseRequestFields,
  chatId: Id<'chats'>,
  parent?: CourseRequestParent
): Promise<Id<'courseRequests'>> {
  const requestId = await context.db.insert('courseRequests', {
    ownerId: fields.ownerId,
    topic: fields.topic,
    ...(fields.goal ? { goal: fields.goal } : {}),
    status: 'queued',
    stepsDone: [],
    origin: fields.origin,
    chatId,
    ...(parent ? { parent } : {}),
    updatedAt: Date.now()
  });
  await context.db.patch(chatId, { requestId, updatedAt: Date.now() });
  await scheduleServerBuild(context, requestId, fields.origin);
  return requestId;
}

async function placeInNewChat(context: MutationCtx, fields: CourseRequestFields): Promise<CourseRequestPlacement> {
  const chatId = await insertChat(context, fields.ownerId, fields.topic);
  const requestId = await insertRequest(context, fields, chatId);
  return { requestId, chatId, isInNewChat: true };
}

export const createForOwner = internalMutation({
  args: courseRequestFields,
  handler: async (context, fields): Promise<Id<'courseRequests'>> => (await placeInNewChat(context, fields)).requestId
});

async function placeInChat(
  context: MutationCtx,
  fields: CourseRequestFields,
  chatId: string
): Promise<CourseRequestPlacement> {
  const chat = await loadChatForOwner(context, fields.ownerId, chatId);
  if (!chat || hasCourse(chat)) return placeInNewChat(context, fields);
  const requestId = await insertRequest(context, fields, chat._id);
  if (chat.briefId) await context.db.patch(requestId, { briefId: chat.briefId });
  return { requestId, chatId: chat._id, isInNewChat: false };
}

export const createInChat = internalMutation({
  args: { ...courseRequestFields, chatId: v.string() },
  handler: async (context, { chatId, ...fields }): Promise<CourseRequestPlacement> =>
    placeInChat(context, fields, chatId)
});

export const startOffered = mutation({
  args: { chatId: v.string(), topic: v.string(), goal: v.optional(v.string()) },
  handler: async (context, { chatId, topic, goal }): Promise<StartOfferedCourseOutcome> => {
    const ownerId = await readOwnerId(context);
    if (!ownerId) return { kind: 'rejected', problem: 'Sign in to build a course.' };
    const normalizedTopic = normalizeTopic(topic);
    const normalizedGoal = goal?.trim() ?? '';
    const problem = readTopicProblem(normalizedTopic) ?? readGoalProblem(normalizedGoal);
    if (problem) return { kind: 'rejected', problem };
    if (!(await loadChatForOwner(context, ownerId, chatId)))
      return { kind: 'rejected', problem: 'That chat is not here.' };
    const placement = await placeInChat(
      context,
      { ownerId, topic: normalizedTopic, ...(normalizedGoal ? { goal: normalizedGoal } : {}), origin: 'chat' },
      chatId
    );
    return { kind: 'started', ...placement };
  }
});
