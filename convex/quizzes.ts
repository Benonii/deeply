import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalQuery, mutation, query } from './_generated/server';
import { currentUser } from './auth';
import { readLearnerCourseIdForChat } from './chatCourses';
import { loadChatForOwner } from './chats';
import { findPartOutput } from './lib/chatHistory';
import { QUIZ_REVIEW_PART_TYPE } from './lib/chatParts';
import { listModuleQuestions, readQuizSubjectId, scoreQuizAnswers } from './lib/quiz';
import { readLatestQuizResults } from './lib/quiz';
import { quizChoice } from './lib/validators';
import { saveConceptActivity } from './mastery';
import { findModule, readCourseSource } from './player/courseSource';
import { toQuizAttemptView } from './chat/turnData';

import type { Doc } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import type { QuizAttemptOwnerView, QuizReview } from './lib/types';
import type { QuizResult, QuizReviewStatus, QuizSubmitResult } from './lib/types';
import type { Learner, ScoredQuizAttempt } from './lib/types';

const MAXIMUM_ID_LENGTH = 64;

const REVIEW_WAIT_MILLISECONDS = 2 * 60_000;

const MAXIMUM_ATTEMPTS_READ = 500;

const NOT_THIS_COURSE_MESSAGE = 'This quiz does not belong to this chat. Reopen the course from its chat.';

async function recordAnswers(context: MutationCtx, learner: Learner, attempt: ScoredQuizAttempt) {
  for (const answer of attempt.answers) {
    if (!answer.conceptId) continue;
    await saveConceptActivity(context, learner, {
      courseId: attempt.courseId,
      moduleId: attempt.moduleId,
      conceptId: answer.conceptId,
      subjectId: readQuizSubjectId(answer.questionId),
      detail: { kind: 'quizAnswer', choice: answer.choice, isCorrect: answer.isCorrect }
    });
  }
}

export const submit = mutation({
  args: {
    chatId: v.string(),
    courseId: v.string(),
    moduleId: v.string(),
    deviceId: v.string(),
    choices: v.array(quizChoice)
  },
  handler: async (context, input): Promise<QuizSubmitResult> => {
    const user = await currentUser(context);
    if (!user) return { status: 'auth' };
    const chat = await loadChatForOwner(context, String(user._id), input.chatId);
    if (!chat || (await readLearnerCourseIdForChat(context, chat)) !== input.courseId)
      return { status: 'invalid', message: NOT_THIS_COURSE_MESSAGE };
    const source = await readCourseSource(context, input.courseId, String(user._id));
    const pack = source ? findModule(source, input.moduleId) : null;
    if (!pack) return { status: 'invalid', message: 'That module is not in this course.' };
    const scoring = scoreQuizAnswers(listModuleQuestions(pack), input.choices);
    if (scoring.kind === 'rejected') return { status: 'invalid', message: scoring.problem };
    const learner = { deviceId: input.deviceId.slice(0, MAXIMUM_ID_LENGTH), userId: String(user._id) };
    const attempt = { courseId: input.courseId, moduleId: input.moduleId, answers: scoring.answers };
    await recordAnswers(context, learner, attempt);
    const attemptId = await context.db.insert('quizAttempts', {
      chatId: chat._id,
      ...attempt,
      scoreByConcept: scoring.scoreByConcept,
      completedAt: Date.now()
    });
    await context.scheduler.runAfter(0, internal.chat.review.run, { attemptId });
    return { status: 'submitted', attemptId, correct: scoring.correct, total: scoring.total };
  }
});

async function hasReview(context: QueryCtx, attempt: Doc<'quizAttempts'>) {
  const rows = await context.db
    .query('chatMessages')
    .withIndex('by_chat', (indexRange) => indexRange.eq('chatId', attempt.chatId).gte('createdAt', attempt.completedAt))
    .collect();
  return rows.some((row) => findPartOutput<QuizReview>(row.parts, QUIZ_REVIEW_PART_TYPE)?.attemptId === attempt._id);
}

async function readOwnerChat(context: QueryCtx, chatId: string) {
  const user = await currentUser(context);
  return user ? loadChatForOwner(context, String(user._id), chatId) : null;
}

export const reviewStatus = query({
  args: { chatId: v.string() },
  handler: async (context, { chatId }): Promise<QuizReviewStatus> => {
    const chat = await readOwnerChat(context, chatId);
    if (!chat) return { isReviewing: false };
    const latest = await context.db
      .query('quizAttempts')
      .withIndex('by_chat', (indexRange) => indexRange.eq('chatId', chat._id))
      .order('desc')
      .first();
    if (!latest || Date.now() - latest.completedAt > REVIEW_WAIT_MILLISECONDS) return { isReviewing: false };
    return { isReviewing: !(await hasReview(context, latest)) };
  }
});

export const listResults = query({
  args: { chatId: v.string() },
  handler: async (context, { chatId }): Promise<QuizResult[]> => {
    const chat = await readOwnerChat(context, chatId);
    if (!chat) return [];
    const attempts = await context.db
      .query('quizAttempts')
      .withIndex('by_chat', (indexRange) => indexRange.eq('chatId', chat._id))
      .order('desc')
      .take(MAXIMUM_ATTEMPTS_READ);
    return readLatestQuizResults(attempts);
  }
});

export const readAttempt = internalQuery({
  args: { attemptId: v.id('quizAttempts') },
  handler: async (context, { attemptId }): Promise<QuizAttemptOwnerView | null> => {
    const attempt = await context.db.get(attemptId);
    const chat = attempt ? await context.db.get(attempt.chatId) : null;
    if (!attempt || !chat) return null;
    return { ...toQuizAttemptView(attempt), chatId: chat._id, ownerId: chat.ownerId };
  }
});
