import { v } from 'convex/values';

import { internal } from '../_generated/api';
import { internalAction } from '../_generated/server';
import { buildQuizReview, buildQuizReviewPart } from '../lib/quizReview';
import { findModule } from '../player/courseSource';
import { buildChatContext } from './context';
import { buildChatInstructions, generateChatText, logChatContext } from './model';
import { buildReviewPrompt } from './prompt';

import type { Id } from '../_generated/dataModel';
import type { QuizReview } from '../lib/types';
import type { ChatContext } from './types';

const REVIEW_OUTPUT_TOKENS = 400;

async function writeReviewSummary(context: ChatContext, review: QuizReview): Promise<string> {
  try {
    const messages = [...context.messages, { role: 'user' as const, content: buildReviewPrompt(review) }];
    return await generateChatText(buildChatInstructions(context), messages, REVIEW_OUTPUT_TOKENS);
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
    const context = buildChatContext(turnData);
    logChatContext('quiz review context', attempt.chatId, context);
    const summary = await writeReviewSummary(context, buildQuizReview(attempt, pack));
    const review = buildQuizReview(attempt, pack, summary);
    await actionContext.runMutation(internal.chatPushes.postAssistantMessage, {
      chatId: attempt.chatId as Id<'chats'>,
      parts: [buildQuizReviewPart(review)]
    });
  }
});
