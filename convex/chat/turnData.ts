import { v } from 'convex/values';

import { internalQuery } from '../_generated/server';
import { readChatBrief } from '../briefs';
import { readLearnerCourseIdForChat } from '../chatCourses';
import { listHistoryImages } from '../chatImageRows';
import { loadChatForOwner } from '../chats';
import { listSubCourseTopics, readParentCourse } from '../subCourseParents';
import { readCourseSource } from '../player/courseSource';
import { panePosition } from './validators';

import type { Doc, Id } from '../_generated/dataModel';
import type { QueryCtx } from '../_generated/server';
import type { PanePosition, QuizAttemptView, StoredChatRow } from '../lib/types';
import type { ChatCourseRequestBrief, ChatTurnData, ExplainBackGradeLine, LearnerConceptState } from './types';
import type { SubCourseParentContext, TopicBrief } from './types';

const HISTORY_ROW_LIMIT = 80;

const ATTEMPT_LIMIT = 3;

const ACTIVITY_LIMIT = 500;

export function toQuizAttemptView(row: Doc<'quizAttempts'>): QuizAttemptView {
  return { attemptId: row._id, courseId: row.courseId, moduleId: row.moduleId, answers: row.answers };
}

export async function listHistoryRows(context: QueryCtx, chatId: Id<'chats'>, limit: number): Promise<StoredChatRow[]> {
  const rows = await context.db
    .query('chatMessages')
    .withIndex('by_chat', (indexRange) => indexRange.eq('chatId', chatId))
    .order('desc')
    .take(limit);
  return rows.reverse().map((row) => ({ id: row._id, role: row.role, parts: row.parts, createdAt: row.createdAt }));
}

async function readRequestBrief(context: QueryCtx, chat: Doc<'chats'>): Promise<ChatCourseRequestBrief | null> {
  const request = chat.requestId ? await context.db.get(chat.requestId) : null;
  if (!request || request.ownerId !== chat.ownerId) return null;
  const done = request.stepsDone.length > 0 ? `, done so far: ${request.stepsDone.join(', ')}` : '';
  return { topic: request.topic, goal: request.goal ?? '', stage: `${request.status}${done}` };
}

async function listMasteryStates(context: QueryCtx, userId: string, courseId: string): Promise<LearnerConceptState[]> {
  const rows = await context.db
    .query('mastery')
    .withIndex('by_user', (indexRange) => indexRange.eq('userId', userId).eq('courseId', courseId))
    .collect();
  return rows.map((row) => ({
    conceptId: row.conceptId,
    lastResult: row.lastResult,
    attempts: row.attempts,
    correct: row.correct
  }));
}

async function listExplainBackGrades(context: QueryCtx, userId: string, courseId: string) {
  const rows = await context.db
    .query('conceptActivity')
    .withIndex('by_user', (indexRange) => indexRange.eq('userId', userId).eq('courseId', courseId))
    .take(ACTIVITY_LIMIT);
  return rows.flatMap((row): ExplainBackGradeLine[] =>
    row.detail.kind === 'explainBack' && row.detail.status === 'graded'
      ? [{ conceptId: row.conceptId, isPass: row.detail.isPass }]
      : []
  );
}

async function listRecentAttempts(context: QueryCtx, chatId: Id<'chats'>): Promise<QuizAttemptView[]> {
  const rows = await context.db
    .query('quizAttempts')
    .withIndex('by_chat', (indexRange) => indexRange.eq('chatId', chatId))
    .order('desc')
    .take(ATTEMPT_LIMIT);
  return rows.map(toQuizAttemptView);
}

async function readSubCourseParent(context: QueryCtx, chat: Doc<'chats'>): Promise<SubCourseParentContext | null> {
  const request = chat.requestId ? await context.db.get(chat.requestId) : null;
  if (!request?.parent || request.ownerId !== chat.ownerId) return null;
  const course = await readParentCourse(context, chat.ownerId, request.parent);
  const mastery = await listMasteryStates(context, chat.ownerId, course.learnerCourseId);
  return { course, goal: request.goal ?? '', mastery };
}

function readPaneModule(pane: PanePosition | undefined, learnerCourseId: string | null) {
  if (!pane || !learnerCourseId || pane.courseId !== learnerCourseId) return null;
  return { moduleId: pane.moduleId, sectionId: pane.sectionId };
}

async function readTopicBrief(context: QueryCtx, chat: Doc<'chats'>): Promise<TopicBrief | null> {
  const brief = await readChatBrief(context, chat);
  return brief ? { title: brief.title, body: brief.body, sources: brief.sources } : null;
}

export async function readTurnData(
  context: QueryCtx,
  chat: Doc<'chats'>,
  pane: PanePosition | undefined
): Promise<ChatTurnData> {
  const learnerCourseId = await readLearnerCourseIdForChat(context, chat);
  const course = learnerCourseId ? await readCourseSource(context, learnerCourseId, chat.ownerId) : null;
  const hasCourse = Boolean(course && course.modules.length > 0);
  const history = await listHistoryRows(context, chat._id, HISTORY_ROW_LIMIT);
  return {
    chatId: chat._id,
    parent: await readSubCourseParent(context, chat),
    subCourseTopics: await listSubCourseTopics(context, chat),
    learnerCourseId,
    course: hasCourse ? course : null,
    request: hasCourse ? null : await readRequestBrief(context, chat),
    topicBrief: hasCourse ? null : await readTopicBrief(context, chat),
    pane: hasCourse ? readPaneModule(pane, learnerCourseId) : null,
    mastery: learnerCourseId ? await listMasteryStates(context, chat.ownerId, learnerCourseId) : [],
    attempts: await listRecentAttempts(context, chat._id),
    explainBacks: learnerCourseId ? await listExplainBackGrades(context, chat.ownerId, learnerCourseId) : [],
    memory: chat.memory ?? null,
    history,
    historyImages: await listHistoryImages(context, history)
  };
}

export const read = internalQuery({
  args: { ownerId: v.string(), chatId: v.string(), pane: v.optional(panePosition) },
  handler: async (context, { ownerId, chatId, pane }): Promise<ChatTurnData | null> => {
    const chat = await loadChatForOwner(context, ownerId, chatId);
    return chat ? readTurnData(context, chat, pane) : null;
  }
});
