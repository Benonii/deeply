import { deleteImage, releaseMessageImages } from './chatImageRows';
import { removeChatCourse } from './courseRemoval';
import { buildSubCourseLinePart } from './lib/subCourses';
import { deleteChatBrief } from './briefs';

import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import type { RemoveChatOutcome, SubCourseChoice, SubCourseLineData } from './lib/types';

const NO_KEPT_IMAGES: ReadonlySet<string> = new Set();

export function listSubCourseChats(context: QueryCtx, parentChatId: Id<'chats'>): Promise<Doc<'chats'>[]> {
  return context.db
    .query('chats')
    .withIndex('by_parent', (indexRange) => indexRange.eq('parentChatId', parentChatId))
    .order('desc')
    .collect();
}

export async function postSubCourseLine(
  context: MutationCtx,
  parentChatId: Id<'chats'>,
  line: SubCourseLineData
): Promise<void> {
  const parts = [buildSubCourseLinePart(line)];
  await context.db.insert('chatMessages', { chatId: parentChatId, role: 'assistant', parts, createdAt: Date.now() });
}

async function deleteChatMessages(context: MutationCtx, chatId: Id<'chats'>): Promise<void> {
  const messages = await context.db
    .query('chatMessages')
    .withIndex('by_chat', (indexRange) => indexRange.eq('chatId', chatId))
    .collect();
  for (const message of messages) {
    await releaseMessageImages(context, message._id, NO_KEPT_IMAGES);
    await context.db.delete(message._id);
  }
}

async function deleteChatImages(context: MutationCtx, chatId: Id<'chats'>): Promise<void> {
  const images = await context.db
    .query('chatImages')
    .withIndex('by_chat_created', (indexRange) => indexRange.eq('chatId', chatId))
    .collect();
  for (const image of images) await deleteImage(context, image);
}

async function deleteQuizAttempts(context: MutationCtx, chatId: Id<'chats'>): Promise<void> {
  const attempts = await context.db
    .query('quizAttempts')
    .withIndex('by_chat', (indexRange) => indexRange.eq('chatId', chatId))
    .collect();
  for (const attempt of attempts) await context.db.delete(attempt._id);
}

async function deleteChatRows(context: MutationCtx, chat: Doc<'chats'>): Promise<string | null> {
  await deleteChatMessages(context, chat._id);
  await deleteChatImages(context, chat._id);
  await deleteQuizAttempts(context, chat._id);
  await deleteChatBrief(context, chat._id);
  const removedCourseId = await removeChatCourse(context, chat);
  await context.db.delete(chat._id);
  return removedCourseId;
}

async function settleSubCourses(
  context: MutationCtx,
  subCourses: Doc<'chats'>[],
  choice: SubCourseChoice
): Promise<(string | null)[]> {
  const removedCourseIds: (string | null)[] = [];
  for (const subCourse of subCourses) {
    if (choice === 'delete') removedCourseIds.push(await deleteChatRows(context, subCourse));
    else await context.db.patch(subCourse._id, { parentChatId: undefined });
  }
  return removedCourseIds;
}

export async function removeChat(
  context: MutationCtx,
  chat: Doc<'chats'>,
  choice: SubCourseChoice | undefined
): Promise<RemoveChatOutcome> {
  const subCourses = await listSubCourseChats(context, chat._id);
  if (subCourses.length > 0 && !choice) return { kind: 'choice needed', subCourseCount: subCourses.length };
  const subCourseCourseIds = choice ? await settleSubCourses(context, subCourses, choice) : [];
  const removedCourseIds = [await deleteChatRows(context, chat), ...subCourseCourseIds];
  const subCourseIds = subCourses.map((subCourse) => subCourse._id);
  return {
    kind: 'removed',
    removedChatIds: [chat._id, ...(choice === 'delete' ? subCourseIds : [])],
    movedChatIds: choice === 'moveToTop' ? subCourseIds : [],
    removedCourseIds: removedCourseIds.filter((courseId) => courseId !== null)
  };
}
