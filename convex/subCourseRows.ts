import { deleteImage, releaseMessageImages } from './chatImageRows';

import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import type { RemoveChatOutcome, SubCourseChoice } from './lib/types';

const NO_KEPT_IMAGES: ReadonlySet<string> = new Set();

export function listSubCourseChats(context: QueryCtx, parentChatId: Id<'chats'>): Promise<Doc<'chats'>[]> {
  return context.db
    .query('chats')
    .withIndex('by_parent', (indexRange) => indexRange.eq('parentChatId', parentChatId))
    .order('desc')
    .collect();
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

async function unlinkCourseRequest(context: MutationCtx, chat: Doc<'chats'>): Promise<void> {
  const request = chat.requestId ? await context.db.get(chat.requestId) : null;
  if (request?.chatId === chat._id) await context.db.patch(request._id, { chatId: undefined });
}

async function deleteChatRows(context: MutationCtx, chat: Doc<'chats'>): Promise<void> {
  await deleteChatMessages(context, chat._id);
  await deleteChatImages(context, chat._id);
  await deleteQuizAttempts(context, chat._id);
  await unlinkCourseRequest(context, chat);
  await context.db.delete(chat._id);
}

async function settleSubCourses(context: MutationCtx, subCourses: Doc<'chats'>[], choice: SubCourseChoice) {
  for (const subCourse of subCourses) {
    if (choice === 'delete') await deleteChatRows(context, subCourse);
    else await context.db.patch(subCourse._id, { parentChatId: undefined });
  }
}

export async function removeChat(
  context: MutationCtx,
  chat: Doc<'chats'>,
  choice: SubCourseChoice | undefined
): Promise<RemoveChatOutcome> {
  const subCourses = await listSubCourseChats(context, chat._id);
  if (subCourses.length > 0 && !choice) return { kind: 'choice needed', subCourseCount: subCourses.length };
  if (choice) await settleSubCourses(context, subCourses, choice);
  await deleteChatRows(context, chat);
  const subCourseIds = subCourses.map((subCourse) => subCourse._id);
  return {
    kind: 'removed',
    removedChatIds: [chat._id, ...(choice === 'delete' ? subCourseIds : [])],
    movedChatIds: choice === 'moveToTop' ? subCourseIds : []
  };
}
