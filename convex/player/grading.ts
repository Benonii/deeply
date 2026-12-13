import { generateId, streamText } from 'ai';

import { internal } from '../_generated/api';
import { recordModelUsage } from '../chat/meter';
import { rateLimiter } from '../rateLimits';
import { readPlayerModelID, selectGradeModel } from './model';
import { buildGradeMessages, GRADE_SYSTEM } from './prompts';
import { readRubricResult } from './rubric';

import type { FilePart } from 'ai';

import type { ActionCtx } from '../_generated/server';
import type { GradeOutcome, GradeRequest, GradeSubject } from './types';

const MAXIMUM_GRADE_TOKENS = 900;

const GRADE_FAILED_MESSAGE = "Couldn't mark that just now. Try again.";

async function markAnswer(
  actionContext: ActionCtx,
  request: GradeRequest,
  subject: GradeSubject,
  answerImages: FilePart[]
) {
  const { model, providerOptions } = selectGradeModel();
  const stream = streamText({
    model,
    system: GRADE_SYSTEM,
    messages: buildGradeMessages(subject.block, subject.answer, answerImages),
    maxOutputTokens: MAXIMUM_GRADE_TOKENS,
    maxRetries: 2,
    providerOptions
  });
  const text = await stream.text;
  await recordModelUsage(actionContext, {
    userId: request.userId,
    kind: 'explainBack',
    reference: `explainBack:${generateId()}`,
    modelId: readPlayerModelID(),
    usage: await stream.totalUsage
  });
  const reading = readRubricResult(text, subject.block.rubric);
  if (reading.status === 'unreadable') throw new Error(`unreadable grade: ${reading.reason}`);
  const saved = await actionContext.runMutation(internal.mastery.saveExplainBackGrade, {
    ...request,
    conceptId: subject.block.conceptId,
    points: reading.points,
    isPass: reading.isPass
  });
  return { saved, reading };
}

export async function gradeExplainBack(
  actionContext: ActionCtx,
  request: GradeRequest,
  answerImages: FilePart[] = []
): Promise<GradeOutcome> {
  const subject = await actionContext.runQuery(internal.player.explainBack.readSubject, request);
  if (!subject) return { result: { status: 'unsupported' }, subject: null, points: [] };
  if (subject.isGraded) return { result: { status: 'alreadyGraded' }, subject, points: [] };
  const everyone = await rateLimiter.limit(actionContext, 'explainBackGlobal');
  if (!everyone.ok) return { result: { status: 'rate', retryAfterMs: everyone.retryAfter }, subject, points: [] };
  try {
    const { saved, reading } = await markAnswer(actionContext, request, subject, answerImages);
    if (saved.status === 'notFound') return { result: { status: 'unsupported' }, subject, points: [] };
    if (saved.status === 'alreadyGraded') return { result: { status: 'alreadyGraded' }, subject, points: [] };
    return { result: { status: 'graded', isPass: reading.isPass }, subject, points: reading.points };
  } catch (error) {
    console.error('explain-back grading failed', error instanceof Error ? error.message : String(error));
    return { result: { status: 'error', message: GRADE_FAILED_MESSAGE }, subject, points: [] };
  }
}
