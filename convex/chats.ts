import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalMutation, mutation, query } from './_generated/server';
import { currentUser } from './auth';
import { readChatCourseState, readCourseBySlug } from './chatCourses';
import { attachImages, buildClaimedImageParts, claimImages, releaseMessageImages } from './chatImageRows';
import { showImages } from './chatImageRows';
import { resolveQuotedReplies } from './chatQuoteRows';
import { hasOpeningTitle, nameChatAfterReply, nameCourseChat } from './chatTitleRows';
import { removeChat } from './subCourseRows';
import { NEW_CHAT_TITLE, readChatTitle } from './lib/chats';
import { readTurnTitleText } from './lib/chatQuotes';
import { readOwnedChat } from './lib/chats';
import { toUIMessage } from './lib/chats';
import { buildQuotePart } from './lib/chatHistory';
import { readWithdrawnTail } from './lib/chatTurns';
import { saveCourseModuleProgress } from './lib/courseCards';
import { UNAVAILABLE_IMAGE_MESSAGE } from './lib/chatImages';
import { subCourseChoice } from './lib/courseRequests';
import { readCourseChatTitle } from './lib/titles';
import { chatQuote, courseChatOpening } from './lib/validators';

import type { UIMessage } from 'ai';
import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import type { ChatLinks, ChatListRow, ChatSummary } from './lib/types';
import type { ChatTurn, ChatWithMessages, CourseChatOpening } from './lib/types';
import type { RemoveChatOutcome, SavedChatMessage } from './lib/types';

const CHAT_LIST_LIMIT = 50;

const SHOWN_MESSAGE_LIMIT = 200;

const TAIL_SCAN_LIMIT = 8;

export async function loadChatForOwner(
  context: QueryCtx,
  ownerId: string,
  chatId: string
): Promise<Doc<'chats'> | null> {
  const id = context.db.normalizeId('chats', chatId);
  if (!id) return null;
  return readOwnedChat(await context.db.get(id), ownerId);
}

export function insertChat(
  context: MutationCtx,
  ownerId: string,
  title: string,
  links: ChatLinks = {},
  updatedAt = Date.now()
): Promise<Id<'chats'>> {
  return context.db.insert('chats', { ownerId, title: readChatTitle(title), ...links, updatedAt });
}

export async function listRecentMessages(context: QueryCtx, chatId: Id<'chats'>, limit: number): Promise<UIMessage[]> {
  const rows = await context.db
    .query('chatMessages')
    .withIndex('by_chat', (indexRange) => indexRange.eq('chatId', chatId))
    .order('desc')
    .take(limit);
  const shownRows = await Promise.all(rows.reverse().map((row) => showImages(context, row)));
  return shownRows.map(toUIMessage);
}

export function toChatSummary(chat: Doc<'chats'>): ChatSummary {
  return {
    id: chat._id,
    title: chat.title,
    courseId: chat.courseId ?? null,
    requestId: chat.requestId ?? null,
    parentChatId: chat.parentChatId ?? null,
    updatedAt: chat.updatedAt
  };
}

export async function saveMessage(
  context: MutationCtx,
  chatId: Id<'chats'>,
  message: SavedChatMessage
): Promise<Id<'chatMessages'> | null> {
  const now = Date.now();
  if (message.role === 'system') return null;
  const messageId = await context.db.insert('chatMessages', {
    chatId,
    role: message.role,
    parts: message.parts,
    ...(message.clientMessageId ? { clientMessageId: message.clientMessageId } : {}),
    ...(message.isCutOff ? { isCutOff: true } : {}),
    createdAt: now
  });
  await context.db.patch(chatId, { updatedAt: now });
  return messageId;
}

async function withdrawUnshownTail(
  context: MutationCtx,
  chat: Doc<'chats'>,
  parentMessageId: string | null,
  keptImageIds: ReadonlySet<string>
): Promise<void> {
  const rows = await context.db
    .query('chatMessages')
    .withIndex('by_chat', (indexRange) => indexRange.eq('chatId', chat._id))
    .order('desc')
    .take(TAIL_SCAN_LIMIT);
  const tail = rows.reverse().map((row) => ({ ...row, id: row._id }));
  const withdrawnRows = readWithdrawnTail(tail, parentMessageId);
  const isOpeningWithdrawn = withdrawnRows.length > 0 && withdrawnRows.length === rows.length;
  if (isOpeningWithdrawn && (await hasOpeningTitle(context, chat))) {
    await context.db.patch(chat._id, { title: NEW_CHAT_TITLE });
  }
  for (const row of withdrawnRows) {
    await releaseMessageImages(context, row._id, keptImageIds);
    await context.db.delete(row._id);
  }
}

async function openChatForTurn(context: MutationCtx, ownerId: string, chatId: string | undefined, text: string) {
  if (chatId === undefined) return insertChat(context, ownerId, text);
  const chat = await loadChatForOwner(context, ownerId, chatId);
  if (!chat) return null;
  if (chat.title === NEW_CHAT_TITLE) await context.db.patch(chat._id, { title: readChatTitle(text) });
  return chat._id;
}

export async function readOwnerId(context: QueryCtx): Promise<string | null> {
  const user = await currentUser(context);
  return user ? String(user._id) : null;
}

export async function toChatListRow(context: QueryCtx, chat: Doc<'chats'>): Promise<ChatListRow> {
  return { ...toChatSummary(chat), course: await readChatCourseState(context, chat) };
}

export async function findCourseChat(context: QueryCtx, ownerId: string, courseId: string) {
  return context.db
    .query('chats')
    .withIndex('by_owner_course', (indexRange) => indexRange.eq('ownerId', ownerId).eq('courseId', courseId))
    .first();
}

async function findUnlinkedCourseRequest(context: QueryCtx, ownerId: string, course: Doc<'courses'>) {
  const requests = await context.db
    .query('courseRequests')
    .withIndex('by_course', (indexRange) => indexRange.eq('courseId', course._id))
    .collect();
  return requests.find((request) => request.ownerId === ownerId && !request.chatId) ?? null;
}

async function openGeneratedCourseChat(
  context: MutationCtx,
  ownerId: string,
  course: Doc<'courses'>,
  updatedAt = Date.now()
) {
  const request = await findUnlinkedCourseRequest(context, ownerId, course);
  const requestLink = request ? { requestId: request._id } : {};
  const courseLink = { courseId: course.slug, ...requestLink };
  const title = readCourseChatTitle(course.meta) ?? course.topic;
  const chatId = await insertChat(context, ownerId, title, courseLink, updatedAt);
  if (request) await context.db.patch(request._id, { chatId });
  return chatId;
}

async function openCourseChat(context: MutationCtx, ownerId: string, opening: CourseChatOpening) {
  const course = await readCourseBySlug(context, opening.courseId);
  if (course?.ownerId !== ownerId) return null;
  return openGeneratedCourseChat(context, ownerId, course);
}

async function findRequestChatId(context: QueryCtx, ownerId: string, course: Doc<'courses'>) {
  const requests = await context.db
    .query('courseRequests')
    .withIndex('by_course', (indexRange) => indexRange.eq('courseId', course._id))
    .collect();
  return requests.find((request) => request.ownerId === ownerId && request.chatId)?.chatId ?? null;
}

async function adoptCourse(context: MutationCtx, ownerId: string, course: Doc<'courses'>): Promise<boolean> {
  const courseChat = await findCourseChat(context, ownerId, course.slug);
  if (courseChat) {
    await nameCourseChat(context, courseChat, course);
    return false;
  }
  const requestChatId = await findRequestChatId(context, ownerId, course);
  if (requestChatId) {
    await context.db.patch(requestChatId, { courseId: course.slug });
    return false;
  }
  await openGeneratedCourseChat(context, ownerId, course, course._creationTime);
  return true;
}

export async function adoptOwnerCourses(context: MutationCtx, ownerId: string): Promise<number> {
  const courses = await context.db
    .query('courses')
    .withIndex('by_owner', (indexRange) => indexRange.eq('ownerId', ownerId))
    .collect();
  let adopted = 0;
  for (const course of courses) {
    if (!course.moduleProgress) await saveCourseModuleProgress(context, course._id);
    if (await adoptCourse(context, ownerId, course)) adopted += 1;
  }
  return adopted;
}

export const mine = query({
  args: {},
  handler: async (context): Promise<ChatListRow[]> => {
    const ownerId = await readOwnerId(context);
    if (!ownerId) return [];
    const chats = await context.db
      .query('chats')
      .withIndex('by_owner_updated', (indexRange) => indexRange.eq('ownerId', ownerId))
      .order('desc')
      .take(CHAT_LIST_LIMIT);
    return Promise.all(chats.map((chat) => toChatListRow(context, chat)));
  }
});

export const openForCourse = mutation({
  args: courseChatOpening,
  handler: async (context, opening): Promise<Id<'chats'> | null> => {
    const ownerId = await readOwnerId(context);
    if (!ownerId) return null;
    const existing = await findCourseChat(context, ownerId, opening.courseId);
    if (existing) return existing._id;
    return openCourseChat(context, ownerId, opening);
  }
});

export const get = query({
  args: { chatId: v.string() },
  handler: async (context, { chatId }): Promise<ChatWithMessages | null> => {
    const ownerId = await readOwnerId(context);
    if (!ownerId) return null;
    const chat = await loadChatForOwner(context, ownerId, chatId);
    if (!chat) return null;
    return { chat: toChatSummary(chat), messages: await listRecentMessages(context, chat._id, SHOWN_MESSAGE_LIMIT) };
  }
});

export const beginTurn = internalMutation({
  args: {
    ownerId: v.string(),
    chatId: v.optional(v.string()),
    parentMessageId: v.optional(v.union(v.string(), v.null())),
    text: v.string(),
    quotes: v.array(chatQuote),
    imageIds: v.array(v.string()),
    clientMessageId: v.optional(v.string())
  },
  handler: async (context, turn): Promise<ChatTurn> => {
    const { ownerId, chatId, parentMessageId, text, quotes, imageIds, clientMessageId } = turn;
    const chat = chatId === undefined ? null : await loadChatForOwner(context, ownerId, chatId);
    if (chat && parentMessageId !== undefined) {
      await withdrawUnshownTail(context, chat, parentMessageId, new Set(imageIds));
    }
    const images = await claimImages(context, ownerId, imageIds);
    if (!images) return { kind: 'image rejected', message: UNAVAILABLE_IMAGE_MESSAGE };
    const openChatId = await openChatForTurn(context, ownerId, chatId, readTurnTitleText(text, quotes));
    if (!openChatId) return { kind: 'chat missing' };
    const textParts = text ? [{ type: 'text' as const, text }] : [];
    const resolvedQuotes = await resolveQuotedReplies(context, openChatId, quotes);
    const quoteParts = resolvedQuotes.map(buildQuotePart);
    const parts = [...quoteParts, ...buildClaimedImageParts(images), ...textParts];
    const message = { role: 'user' as const, parts: parts as UIMessage['parts'], clientMessageId };
    const messageId = await saveMessage(context, openChatId, message);
    if (messageId && images.length > 0) {
      await attachImages(context, images, { chatId: openChatId, messageId });
      await context.scheduler.runAfter(0, internal.chat.captions.write, { messageId, attempt: 0 });
    }
    return { kind: 'started', chatId: openChatId, messageId };
  }
});

export const saveReply = internalMutation({
  args: {
    ownerId: v.string(),
    chatId: v.id('chats'),
    parts: v.array(v.any()),
    clientMessageId: v.optional(v.string()),
    turnMessageId: v.optional(v.union(v.id('chatMessages'), v.null())),
    isCutOff: v.optional(v.boolean())
  },
  handler: async (context, reply): Promise<void> => {
    const { ownerId, chatId, parts, clientMessageId, turnMessageId, isCutOff } = reply;
    const chat = await loadChatForOwner(context, ownerId, chatId);
    if (!chat || parts.length === 0) return;
    if (turnMessageId && !(await context.db.get(turnMessageId))) return;
    await saveMessage(context, chat._id, { role: 'assistant', parts, clientMessageId, isCutOff });
    await nameChatAfterReply(context, chat);
  }
});

export const create = mutation({
  args: {},
  handler: async (context): Promise<Id<'chats'> | null> => {
    const ownerId = await readOwnerId(context);
    return ownerId ? insertChat(context, ownerId, NEW_CHAT_TITLE) : null;
  }
});

export const rename = mutation({
  args: { chatId: v.string(), title: v.string() },
  handler: async (context, { chatId, title }): Promise<boolean> => {
    const ownerId = await readOwnerId(context);
    const chat = ownerId ? await loadChatForOwner(context, ownerId, chatId) : null;
    if (!chat) return false;
    await context.db.patch(chat._id, { title: readChatTitle(title) });
    return true;
  }
});

export const remove = mutation({
  args: { chatId: v.string(), subCourses: v.optional(subCourseChoice) },
  handler: async (context, { chatId, subCourses }): Promise<RemoveChatOutcome> => {
    const ownerId = await readOwnerId(context);
    const chat = ownerId ? await loadChatForOwner(context, ownerId, chatId) : null;
    return chat ? removeChat(context, chat, subCourses) : { kind: 'missing' };
  }
});

export const adoptCourses = mutation({
  args: {},
  handler: async (context): Promise<number> => {
    const ownerId = await readOwnerId(context);
    return ownerId ? adoptOwnerCourses(context, ownerId) : 0;
  }
});
