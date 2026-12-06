import { createUIMessageStream, createUIMessageStreamResponse, generateId } from 'ai';

import { internal } from '../_generated/api';
import { CHAT_ID_HEADER, formatWait } from '../lib/chat';
import { EXPLAIN_BACK_GRADE_PART_TYPE } from '../lib/chatParts';
import { gradeExplainBack } from '../player/grading';
import { readSentImageParts } from './images';

import type { Id } from '../_generated/dataModel';
import type { ActionCtx } from '../_generated/server';
import type { ExplainBackAnswer, ExplainBackGradeView, ExplainBackSubject } from '../lib/types';
import type { GradeOutcome } from '../player/types';

const GRADE_TOOL_NAME = 'explain_back_grade';

const MISSING_MESSAGE = 'That explain-back is not in this course any more, so it could not be marked.';

function toGradeView(outcome: GradeOutcome, subject: ExplainBackSubject): ExplainBackGradeView {
  const gradeResult = outcome.result;
  if (gradeResult.status === 'graded') {
    const points = subject.rubric.map((point, index) => ({
      point,
      isMet: outcome.points[index]?.isMet ?? false,
      note: outcome.points[index]?.note ?? ''
    }));
    return { status: 'graded', isPass: gradeResult.isPass, conceptId: subject.conceptId, points };
  }
  if (gradeResult.status === 'rate')
    return {
      status: 'problem',
      message: `Marking is busy right now. Try again in ${formatWait(gradeResult.retryAfterMs)}.`
    };
  if (gradeResult.status === 'alreadyGraded') return { status: 'problem', message: 'That answer was already marked.' };
  if (gradeResult.status === 'error' || gradeResult.status === 'spend')
    return { status: 'problem', message: gradeResult.message };
  return { status: 'problem', message: MISSING_MESSAGE };
}

async function markAnswer(actionContext: ActionCtx, userId: string, answer: ExplainBackAnswer) {
  const subject = await actionContext.runQuery(internal.explainBacks.readSubjectForChat, {
    ownerId: userId,
    chatId: answer.chatId,
    subjectId: answer.subjectId
  });
  if (!subject) return { status: 'problem' as const, message: MISSING_MESSAGE };
  const request = { courseId: subject.courseId, subjectId: answer.subjectId, deviceId: answer.deviceId, userId };
  await actionContext.runMutation(internal.mastery.recordForUser, {
    ...request,
    moduleId: subject.moduleId,
    conceptId: subject.conceptId,
    detail: { kind: 'explainBack', text: answer.text }
  });
  const answerImages = await readSentImageParts(actionContext, userId, answer.imageIds);
  return toGradeView(await gradeExplainBack(actionContext, request, answerImages), subject);
}

export async function respondWithExplainBackGrade(
  actionContext: ActionCtx,
  userId: string,
  answer: ExplainBackAnswer
): Promise<Response> {
  const view = await markAnswer(actionContext, userId, answer);
  const toolCallId = `explain-back-grade-${Date.now()}`;
  const part = { type: EXPLAIN_BACK_GRADE_PART_TYPE, toolCallId, state: 'output-available', input: {}, output: view };
  const messageId = generateId();
  await actionContext.runMutation(internal.chatPushes.postAssistantMessage, {
    chatId: answer.chatId as Id<'chats'>,
    parts: [part],
    clientMessageId: messageId
  });
  const stream = createUIMessageStream({
    execute: ({ writer }) => {
      writer.write({ type: 'start', messageId });
      writer.write({ type: 'tool-input-available', toolCallId, toolName: GRADE_TOOL_NAME, input: {} });
      writer.write({ type: 'tool-output-available', toolCallId, output: view });
      writer.write({ type: 'finish' });
    }
  });
  return createUIMessageStreamResponse({ stream, headers: { [CHAT_ID_HEADER]: answer.chatId } });
}
