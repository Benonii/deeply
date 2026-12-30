import { v } from 'convex/values';

import { internal } from '../_generated/api';
import { internalAction } from '../_generated/server';
import { buildQuizReview, buildQuizReviewPart } from '../lib/quizReview';
import { findModule } from '../player/courseSource';
import { loadChatContext } from './images';
import { recordModelUsage } from './meter';
import { buildChatPrompt, generateChatText, logChatContext } from './model';
import { buildReviewPrompt } from './prompt';

import type { Id } from '../_generated/dataModel';
import type { ActionCtx } from '../_generated/server';
import type { QuizAttemptOwnerView, QuizReview } from '../lib/types';
import type { ChatContext } from './types';

const REVIEW_OUTPUT_TOKENS = 400;

async function writeReviewSummary(
  actionContext: ActionCtx,
  attempt: QuizAttemptOwnerView,
  context: ChatContext,
  review: QuizReview
): Promise<string> {
  try {
    const prompt = buildChatPrompt(context, [
      ...context.messages,
      { role: 'user', content: buildReviewPrompt(review) }
    ]);
    logChatContext('quiz review context', attempt.chatId, context, prompt);
    const request = { ...prompt, maxOutputTokens: REVIEW_OUTPUT_TOKENS, promptCacheKey: attempt.chatId };
    const { text, usage } = await generateChatText(request);
    const reference = `quizReview:${attempt.attemptId}`;
    await recordModelUsage(actionContext, { userId: attempt.ownerId, kind: 'quizReview', reference, usage });
    return text;
  } catch (error) {
    console.error('quiz review failed', error instanceof Error ? error.message : String(error));
    return '';
  }
}

export const run = internalAction({
  args: { attemptId: v.id('quizAttempts') },
  handler: async (actionContext, { attemptId }) => {
    const attempt = await actionContext.runQuery(internal.quizzes.readAttempt, { attemptId });
    if (!attempt) return;
    const pane = { courseId: attempt.courseId, moduleId: attempt.moduleId, sectionId: '' };
    const turnData = await actionContext.runQuery(internal.chat.turnData.read, {
      ownerId: attempt.ownerId,
      chatId: attempt.chatId,
      pane
    });
    const pack = turnData?.course ? findModule(turnData.course, attempt.moduleId) : null;
    if (!turnData || !pack) return;
    const context = await loadChatContext(actionContext, turnData);
    const summary = await writeReviewSummary(actionContext, attempt, context, buildQuizReview(attempt, pack));
    const review = buildQuizReview(attempt, pack, summary);
    await actionContext.runMutation(internal.chatPushes.postAssistantMessage, {
      chatId: attempt.chatId as Id<'chats'>,
      parts: [buildQuizReviewPart(review)]
    });
  }
});
