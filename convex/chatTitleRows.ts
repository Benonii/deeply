import { internal } from './_generated/api';
import { readCourseBySlug } from './chatCourses';
import { NEW_CHAT_TITLE, readChatTitle, readOpeningTitle } from './lib/chats';
import { COURSE_TITLE_MAX_LENGTH, readCourseChatTitle } from './lib/titles';

import type { Doc } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';

export async function hasOpeningTitle(context: QueryCtx, chat: Doc<'chats'>): Promise<boolean> {
  if (chat.title === NEW_CHAT_TITLE) return true;
  const opening = await context.db
    .query('chatMessages')
    .withIndex('by_chat', (indexRange) => indexRange.eq('chatId', chat._id))
    .first();
  return opening?.role === 'user' && chat.title === readOpeningTitle(opening.parts);
}

async function isCourseChatUnnamed(context: QueryCtx, chat: Doc<'chats'>, course: Doc<'courses'>): Promise<boolean> {
  const automaticTitles = [course.topic, String(course.meta?.title ?? '')].map(readChatTitle);
  if (automaticTitles.includes(chat.title)) return true;
  const isShortName = chat.title.length <= COURSE_TITLE_MAX_LENGTH;
  return isShortName ? false : hasOpeningTitle(context, chat);
}

export async function nameCourseChat(
  context: MutationCtx,
  chat: Doc<'chats'> | null,
  course: Doc<'courses'> | null
): Promise<void> {
  const title = course ? readCourseChatTitle(course.meta) : null;
  if (!chat || !course || !title || chat.title === title) return;
  if (await isCourseChatUnnamed(context, chat, course)) await context.db.patch(chat._id, { title });
}

export async function nameChatAfterReply(context: MutationCtx, chat: Doc<'chats'>): Promise<void> {
  if (!(await hasOpeningTitle(context, chat))) return;
  const course = chat.courseId ? await readCourseBySlug(context, chat.courseId) : null;
  const courseTitle = course ? readCourseChatTitle(course.meta) : null;
  if (courseTitle) await context.db.patch(chat._id, { title: courseTitle });
  else await context.scheduler.runAfter(0, internal.chat.titles.write, { chatId: chat._id });
}
