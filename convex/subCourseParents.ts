import { readLearnerCourseId } from './chatCourses';
import { listSubCourseChats } from './subCourseRows';
import { readOwnedChat } from './lib/chats';
import { buildParentCourseView } from './lib/subCourseParents';
import { readCourseSource } from './player/courseSource';

import type { Doc } from './_generated/dataModel';
import type { QueryCtx } from './_generated/server';
import type { CourseRequestParent, ParentCourseView } from './lib/types';

export async function readParentCourse(
  context: QueryCtx,
  ownerId: string,
  parent: CourseRequestParent
): Promise<ParentCourseView> {
  const learnerCourseId = await readLearnerCourseId(context, parent.courseId);
  const source = await readCourseSource(context, learnerCourseId, ownerId);
  const chat = readOwnedChat(await context.db.get(parent.chatId), ownerId);
  const parentChat = chat ? { id: chat._id, title: chat.title } : null;
  return buildParentCourseView({ parent, learnerCourseId, source, parentChat });
}

export async function readRequestParent(
  context: QueryCtx,
  request: Doc<'courseRequests'>
): Promise<ParentCourseView | null> {
  return request.parent ? readParentCourse(context, request.ownerId, request.parent) : null;
}

export async function readSubCourseTopic(context: QueryCtx, child: Doc<'chats'>): Promise<string> {
  const request = child.requestId ? await context.db.get(child.requestId) : null;
  return request?.ownerId === child.ownerId ? request.topic : child.title;
}

export async function listSubCourseTopics(context: QueryCtx, chat: Doc<'chats'>): Promise<string[]> {
  const children = await listSubCourseChats(context, chat._id);
  const owned = children.filter((child) => child.ownerId === chat.ownerId);
  const oldestFirst = owned.sort((left, right) => left._creationTime - right._creationTime);
  return Promise.all(oldestFirst.map((child) => readSubCourseTopic(context, child)));
}
