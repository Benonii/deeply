import { streamText } from 'ai';

import { internal } from '../_generated/api';
import { rateLimiter } from '../rateLimits';
import { selectGradeModel } from './model';
import { buildGradeMessages, GRADE_SYSTEM } from './prompts';
import { readRubricResult } from './rubric';

import type { FilePart } from 'ai';

import type { ActionCtx } from '../_generated/server';
import type { GradeOutcome, GradeRequest, GradeSubject } from './types';

const MAXIMUM_GRADE_TOKENS = 900;

const GRADE_FAILED_MESSAGE = "Couldn't mark that just now. Try again.";

async function takeGradeAllowance(actionContext: ActionCtx, userId: string) {
  const mine = await rateLimiter.limit(actionContext, 'explainBackDaily', { key: userId });
  if (!mine.ok) return { ok: false, retryAfterMs: mine.retryAfter };
  const everyone = await rateLimiter.limit(actionContext, 'explainBackGlobal');
  if (everyone.ok) return { ok: true, retryAfterMs: 0 };
  await rateLimiter.credit(actionContext, 'explainBackDaily', { key: userId, count: 1 });
  return { ok: false, retryAfterMs: everyone.retryAfter };
}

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
  const reading = readRubricResult(await stream.text, subject.block.rubric);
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
  const allowance = await takeGradeAllowance(actionContext, request.userId);
  if (!allowance.ok) return { result: { status: 'rate', retryAfterMs: allowance.retryAfterMs }, subject, points: [] };
  try {
    const { saved, reading } = await markAnswer(actionContext, request, subject, answerImages);
    if (saved.status === 'notFound') return { result: { status: 'unsupported' }, subject, points: [] };
    if (saved.status === 'alreadyGraded') return { result: { status: 'alreadyGraded' }, subject, points: [] };
    return { result: { status: 'graded', isPass: reading.isPass }, subject, points: reading.points };
  } catch (error) {
    console.error('explain-back grading failed', error instanceof Error ? error.message : String(error));
    await rateLimiter.credit(actionContext, 'explainBackDaily', { key: request.userId, count: 1 });
    return { result: { status: 'error', message: GRADE_FAILED_MESSAGE }, subject, points: [] };
  }
}
