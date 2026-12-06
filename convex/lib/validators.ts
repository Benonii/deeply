import { v } from 'convex/values';

export const chatImageMediaType = v.union(v.literal('image/jpeg'), v.literal('image/png'));

export const articleCheckInOutcome = v.union(v.literal('finished'), v.literal('partway'), v.literal('skip'));

const quizAnswer = v.object({ kind: v.literal('quizAnswer'), choice: v.number(), isCorrect: v.boolean() });
const articleCheckIn = v.object({ kind: v.literal('articleCheckIn'), outcome: articleCheckInOutcome });
const videoWatch = v.object({
  kind: v.literal('videoWatch'),
  watchedSec: v.number(),
  startSec: v.number(),
  endSec: v.number()
});

export const conceptActivityInput = v.union(
  quizAnswer,
  v.object({ kind: v.literal('explainBack'), text: v.string() }),
  articleCheckIn,
  videoWatch
);

export const rubricPointResult = v.object({ isMet: v.boolean(), note: v.string() });

const explainBackPending = v.object({
  kind: v.literal('explainBack'),
  text: v.string(),
  status: v.literal('pending grading')
});

const explainBackGraded = v.object({
  kind: v.literal('explainBack'),
  text: v.string(),
  status: v.literal('graded'),
  points: v.array(rubricPointResult),
  isPass: v.boolean(),
  gradedAt: v.number()
});

export const conceptActivityDetail = v.union(
  quizAnswer,
  explainBackPending,
  explainBackGraded,
  articleCheckIn,
  videoWatch
);

export const masteryCard = v.object({
  cardId: v.union(v.string(), v.number()),
  stability: v.number(),
  stabilityFast: v.number(),
  difficulty: v.number(),
  state: v.union(v.literal(0), v.literal(1), v.literal(2), v.literal(3)),
  scheduleStatus: v.union(v.literal('new'), v.literal('learning'), v.literal('review')),
  dueAt: v.number(),
  lastReviewAt: v.union(v.number(), v.null()),
  reps: v.number(),
  lapses: v.number(),
  scheduledDays: v.number(),
  learningStep: v.number()
});

export const masteryResult = v.union(v.literal('pass'), v.literal('fail'));

export const masteryRow = v.object({
  deviceId: v.string(),
  userId: v.optional(v.string()),
  courseId: v.string(),
  conceptId: v.string(),
  attempts: v.number(),
  correct: v.number(),
  lastResult: masteryResult,
  card: masteryCard,
  updatedAt: v.number()
});

export const conceptActivityRow = v.object({
  deviceId: v.string(),
  userId: v.optional(v.string()),
  courseId: v.string(),
  moduleId: v.string(),
  conceptId: v.string(),
  subjectId: v.string(),
  detail: conceptActivityDetail,
  updatedAt: v.number()
});

export const quickCheckAnswerInput = {
  courseId: v.string(),
  moduleId: v.string(),
  checkId: v.string(),
  choice: v.number(),
  isCorrect: v.boolean()
};

export const quickCheckAnswerRow = v.object({
  userId: v.string(),
  ...quickCheckAnswerInput,
  updatedAt: v.number()
});

export const chatMessageRole = v.union(v.literal('user'), v.literal('assistant'));

export const quizAttemptAnswer = v.object({
  questionId: v.string(),
  conceptId: v.string(),
  choice: v.number(),
  isCorrect: v.boolean()
});

export const conceptScore = v.object({ correct: v.number(), total: v.number() });

export const chatCourseKind = v.literal('generated');

export const courseChatOpening = v.object({ kind: chatCourseKind, courseId: v.string(), title: v.string() });

export const quizChoice = v.object({ questionId: v.string(), choice: v.number() });

export const chatMemory = v.object({ text: v.string(), coveredUntil: v.number() });

export const chatQuote = v.object({
  text: v.string(),
  note: v.string(),
  origin: v.union(v.literal('reply'), v.literal('course'), v.literal('code')),
  messageId: v.optional(v.string()),
  label: v.optional(v.string())
});

export const usageKind = v.union(
  v.literal('chat'),
  v.literal('ask'),
  v.literal('explainBack'),
  v.literal('quizReview'),
  v.literal('chatMemory'),
  v.literal('imageCaption'),
  v.literal('voice'),
  v.literal('simplify'),
  v.literal('serverCourseBuild')
);

export const usagePayer = v.union(v.literal('free'), v.literal('card'));

export const billingStatus = v.union(
  v.literal('free'),
  v.literal('active'),
  v.literal('past_due'),
  v.literal('canceled')
);

export const meteredUsage = v.object({
  inputTokens: v.optional(v.number()),
  inputTokenDetails: v.optional(
    v.object({ cacheReadTokens: v.optional(v.number()), cacheWriteTokens: v.optional(v.number()) })
  ),
  outputTokens: v.optional(v.number())
});

export const usageRow = v.object({
  userId: v.string(),
  kind: usageKind,
  ref: v.string(),
  retailMicros: v.number(),
  modelCostMicros: v.number(),
  payer: usagePayer,
  reportedAt: v.optional(v.number())
});

export const recordUsageInput = v.object({
  userId: v.string(),
  kind: usageKind,
  ref: v.string(),
  modelId: v.optional(v.string()),
  usage: v.optional(meteredUsage),
  transcriptionSeconds: v.optional(v.number()),
  flatMicros: v.optional(v.number())
});
