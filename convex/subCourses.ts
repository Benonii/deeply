import { v } from 'convex/values';

import { internalMutation, mutation, query } from './_generated/server';
import { insertChat, loadChatForOwner, readOwnerId, toChatListRow } from './chats';
import { insertRequest } from './courseRequests';
import { rateLimiter } from './rateLimits';
import { readSubCourseTopic } from './subCourseParents';
import { listSubCourseChats, postSubCourseLine } from './subCourseRows';
import { isAdminUser } from './lib/admin';
import { readOwnedChat } from './lib/chats';
import { subCourseStart } from './lib/courseRequests';
import { checkSubCourseStart, MISSING_CHAT_PROBLEM, NO_COURSE_PROBLEM } from './lib/subCourses';

import type { Doc } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import type { StartSubCourseOutcome, SubCourseListRow, SubCourseStart } from './lib/types';

const HOUR_MILLISECONDS = 3_600_000;

async function findTopLevelChat(context: QueryCtx, ownerId: string, chat: Doc<'chats'>) {
  if (!chat.parentChatId) return chat;
  return readOwnedChat(await context.db.get(chat.parentChatId), ownerId);
}

export async function startSubCourse(
  context: MutationCtx,
  ownerId: string,
  start: SubCourseStart
): Promise<StartSubCourseOutcome> {
  const checked = checkSubCourseStart(start);
  if (checked.kind === 'rejected') return checked;
  const startedFrom = await loadChatForOwner(context, ownerId, start.parentChatId);
  const topLevel = startedFrom ? await findTopLevelChat(context, ownerId, startedFrom) : null;
  if (!startedFrom || !topLevel) return { kind: 'rejected', problem: MISSING_CHAT_PROBLEM };
  if (!startedFrom.courseId) return { kind: 'rejected', problem: NO_COURSE_PROBLEM };
  const parent = { courseId: startedFrom.courseId, chatId: topLevel._id, anchor: checked.anchor };
  const chatId = await insertChat(context, ownerId, checked.topic, { parentChatId: topLevel._id });
  const fields = { ownerId, topic: checked.topic, goal: checked.goal, origin: 'chat' as const };
  const requestId = await insertRequest(context, fields, chatId, parent);
  await postSubCourseLine(context, topLevel._id, { chatId, topic: checked.topic });
  return { kind: 'started', chatId, requestId, parentChatId: topLevel._id };
}

async function readRetryAfter(context: MutationCtx, ownerId: string): Promise<number | null> {
  if (await isAdminUser(context, ownerId)) return null;
  const hourly = await rateLimiter.check(context, 'generateCourse', { key: ownerId });
  if (!hourly.ok) return hourly.retryAfter ?? HOUR_MILLISECONDS;
  const daily = await rateLimiter.check(context, 'generateCourseDaily', { key: ownerId });
  return daily.ok ? null : (daily.retryAfter ?? HOUR_MILLISECONDS);
}

async function countSubCourseStart(context: MutationCtx, ownerId: string): Promise<void> {
  if (await isAdminUser(context, ownerId)) return;
  await rateLimiter.limit(context, 'generateCourse', { key: ownerId });
  await rateLimiter.limit(context, 'generateCourseDaily', { key: ownerId });
}

async function startLimitedSubCourse(
  context: MutationCtx,
  ownerId: string,
  start: SubCourseStart
): Promise<StartSubCourseOutcome> {
  const retryAfterMs = await readRetryAfter(context, ownerId);
  if (retryAfterMs !== null) return { kind: 'rate limited', retryAfterMs };
  const outcome = await startSubCourse(context, ownerId, start);
  if (outcome.kind === 'started') await countSubCourseStart(context, ownerId);
  return outcome;
}

export const start = mutation({
  args: subCourseStart,
  handler: async (context, start): Promise<StartSubCourseOutcome> => {
    const ownerId = await readOwnerId(context);
    if (!ownerId) return { kind: 'rejected', problem: 'Sign in to start a sub-course.' };
    return startLimitedSubCourse(context, ownerId, start);
  }
});

export const startForOwner = internalMutation({
  args: { ownerId: v.string(), ...subCourseStart },
  handler: async (context, { ownerId, ...start }): Promise<StartSubCourseOutcome> =>
    startLimitedSubCourse(context, ownerId, start)
});

export async function toSubCourseListRow(context: QueryCtx, child: Doc<'chats'>): Promise<SubCourseListRow> {
  return { ...(await toChatListRow(context, child)), topic: await readSubCourseTopic(context, child) };
}

export const list = query({
  args: { chatId: v.string() },
  handler: async (context, { chatId }): Promise<SubCourseListRow[]> => {
    const ownerId = await readOwnerId(context);
    const chat = ownerId ? await loadChatForOwner(context, ownerId, chatId) : null;
    if (!chat) return [];
    const children = await listSubCourseChats(context, chat._id);
    return Promise.all(children.map((child) => toSubCourseListRow(context, child)));
  }
});
