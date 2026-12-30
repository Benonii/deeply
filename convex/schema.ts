import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';
import { askRow } from './player/validators';
import { checkMode } from './checks/validators';
import { courseEditStatus, courseEditTool } from './edits/validators';
import { courseRequestOrigin, courseRequestStage, courseRequestStatus } from './lib/courseRequests';
import { courseRequestParent, courseSize } from './lib/courseRequests';
import { chatImageMediaType, chatMemory, chatMessageRole } from './lib/validators';
import { conceptActivityRow, quickCheckAnswerRow } from './lib/validators';
import { conceptScore, masteryRow, quizAttemptAnswer } from './lib/validators';
import { plan, usageRow } from './lib/validators';

export default defineSchema({
  progress: defineTable({
    deviceId: v.string(),
    userId: v.optional(v.string()),
    done: v.record(v.string(), v.boolean()),
    challenges: v.record(v.string(), v.boolean()),
    updatedAt: v.number()
  })
    .index('by_device', ['deviceId'])
    .index('by_user', ['userId']),

  mastery: defineTable(masteryRow)
    .index('by_device', ['deviceId', 'courseId', 'conceptId'])
    .index('by_user', ['userId', 'courseId', 'conceptId']),

  conceptActivity: defineTable(conceptActivityRow)
    .index('by_device', ['deviceId', 'courseId', 'subjectId'])
    .index('by_user', ['userId', 'courseId', 'subjectId']),

  quickCheckAnswers: defineTable(quickCheckAnswerRow).index('by_user', ['userId', 'courseId', 'checkId']),

  asks: defineTable(askRow).index('by_user_module', ['userId', 'courseId', 'moduleId']),

  wallets: defineTable({
    userId: v.string(),
    credits: v.number(),
    lifetimePurchased: v.number(),
    plan: v.optional(plan),
    weekStartAt: v.optional(v.number()),
    weekSpentMicros: v.optional(v.number()),
    polarSubscriptionId: v.optional(v.string())
  }).index('by_user', ['userId']),

  usage: defineTable(usageRow).index('by_user', ['userId']).index('by_ref', ['ref']).index('by_plan', ['plan']),

  costAlerts: defineTable({ dayStartAt: v.number(), thresholdMicros: v.number() }).index('by_day_threshold', [
    'dayStartAt',
    'thresholdMicros'
  ]),

  ledger: defineTable({
    userId: v.string(),
    delta: v.number(),
    reason: v.union(
      v.literal('signup'),
      v.literal('purchase'),
      v.literal('simplify'),
      v.literal('generateCourse'),
      v.literal('refund'),
      v.literal('admin')
    ),
    ref: v.optional(v.string())
  })
    .index('by_user', ['userId'])
    .index('by_ref', ['ref']),

  simplifications: defineTable({
    key: v.string(),
    level: v.union(v.literal(1), v.literal(2), v.literal(3)),
    text: v.string(),
    sourceChars: v.number()
  }).index('by_key', ['key']),

  courses: defineTable({
    slug: v.string(),
    ownerId: v.string(),
    topic: v.string(),
    kind: v.union(v.literal('concept'), v.literal('repo')),
    repo: v.optional(v.object({ owner: v.string(), name: v.string(), sha: v.string() })),
    status: v.union(
      v.literal('queued'),
      v.literal('planning'),
      v.literal('writing'),
      v.literal('ready'),
      v.literal('failed')
    ),
    visibility: v.optional(v.union(v.literal('public'), v.literal('unlisted'))),
    meta: v.optional(v.any()),
    error: v.optional(v.string()),
    context: v.optional(v.id('_storage')),
    attempts: v.optional(v.number()),
    chargeRef: v.optional(v.string()),
    challengesStatus: v.optional(
      v.union(v.literal('pending'), v.literal('writing'), v.literal('ready'), v.literal('failed'))
    ),
    parentCourseId: v.optional(v.string()),
    retiredCourseId: v.optional(v.string()),
    moduleProgress: v.optional(v.object({ total: v.number(), ready: v.number(), conceptCount: v.number() })),
    size: v.optional(courseSize)
  })
    .index('by_slug', ['slug'])
    .index('by_owner', ['ownerId']),

  courseSearchRows: defineTable({
    ownerId: v.string(),
    courseId: v.string(),
    rowKey: v.string(),
    kind: v.union(v.literal('course'), v.literal('section'), v.literal('term'), v.literal('claim')),
    title: v.string(),
    text: v.string(),
    textHash: v.string(),
    moduleNumber: v.optional(v.number()),
    moduleId: v.optional(v.string()),
    moduleTitle: v.optional(v.string()),
    sectionId: v.optional(v.string()),
    url: v.optional(v.string()),
    embedding: v.optional(v.array(v.float64()))
  })
    .index('by_course', ['courseId', 'rowKey'])
    .searchIndex('search_text', { searchField: 'text', filterFields: ['ownerId', 'courseId'] })
    .vectorIndex('by_embedding', {
      vectorField: 'embedding',
      dimensions: 1536,
      filterFields: ['ownerId', 'courseId']
    }),

  courseSearchSummaries: defineTable({
    courseId: v.string(),
    rows: v.array(
      v.object({
        rowID: v.id('courseSearchRows'),
        rowKey: v.string(),
        textHash: v.string(),
        hasEmbedding: v.boolean()
      })
    )
  }).index('by_course', ['courseId']),

  courseRequests: defineTable({
    ownerId: v.string(),
    topic: v.string(),
    goal: v.optional(v.string()),
    status: courseRequestStatus,
    stepsDone: v.array(courseRequestStage),
    courseId: v.optional(v.id('courses')),
    origin: courseRequestOrigin,
    error: v.optional(v.string()),
    chatId: v.optional(v.id('chats')),
    parent: v.optional(courseRequestParent),
    serverBuildAt: v.optional(v.number()),
    isServerBuilt: v.optional(v.boolean()),
    size: v.optional(courseSize),
    material: v.optional(v.string()),
    updatedAt: v.number()
  })
    .index('by_owner', ['ownerId'])
    .index('by_course', ['courseId']),

  chats: defineTable({
    ownerId: v.string(),
    title: v.string(),
    courseId: v.optional(v.string()),
    requestId: v.optional(v.id('courseRequests')),
    memory: v.optional(chatMemory),
    parentChatId: v.optional(v.id('chats')),
    updatedAt: v.number()
  })
    .index('by_owner_updated', ['ownerId', 'updatedAt'])
    .index('by_owner_course', ['ownerId', 'courseId'])
    .index('by_request', ['requestId'])
    .index('by_parent', ['parentChatId', 'updatedAt']),

  chatMessages: defineTable({
    chatId: v.id('chats'),
    role: chatMessageRole,
    parts: v.array(v.any()),
    clientMessageId: v.optional(v.string()),
    isCutOff: v.optional(v.boolean()),
    createdAt: v.number()
  }).index('by_chat', ['chatId', 'createdAt']),

  chatImages: defineTable({
    ownerId: v.string(),
    chatId: v.optional(v.id('chats')),
    messageId: v.optional(v.id('chatMessages')),
    storageId: v.id('_storage'),
    mediaType: chatImageMediaType,
    width: v.number(),
    height: v.number(),
    byteSize: v.number(),
    filename: v.string(),
    caption: v.optional(v.string()),
    createdAt: v.number()
  })
    .index('by_message', ['messageId'])
    .index('by_chat_created', ['chatId', 'createdAt'])
    .index('by_storage', ['storageId']),

  quizAttempts: defineTable({
    chatId: v.id('chats'),
    courseId: v.string(),
    moduleId: v.string(),
    answers: v.array(quizAttemptAnswer),
    scoreByConcept: v.record(v.string(), conceptScore),
    completedAt: v.number()
  })
    .index('by_chat', ['chatId', 'completedAt'])
    .index('by_course_module', ['courseId', 'moduleId', 'completedAt']),

  profilePhotos: defineTable({
    userId: v.string(),
    storageId: v.id('_storage')
  }).index('by_user', ['userId']),

  agentKeys: defineTable({
    userId: v.string(),
    name: v.string(),
    prefix: v.string(),
    secretHash: v.string(),
    lastUsedAt: v.optional(v.number()),
    revokedAt: v.optional(v.number())
  })
    .index('by_hash', ['secretHash'])
    .index('by_user', ['userId']),

  courseModules: defineTable({
    courseId: v.id('courses'),
    n: v.number(),
    status: v.union(v.literal('pending'), v.literal('writing'), v.literal('ready'), v.literal('failed')),
    outline: v.any(),
    pack: v.optional(v.any()),
    error: v.optional(v.string()),
    attempts: v.optional(v.number()),
    unverified: v.optional(v.boolean()),
    previousPacks: v.optional(v.array(v.any()))
  }).index('by_course', ['courseId', 'n']),

  courseEdits: defineTable({
    courseId: v.id('courses'),
    moduleId: v.string(),
    tool: courseEditTool,
    reason: v.string(),
    createdAt: v.number(),
    status: courseEditStatus,
    packHash: v.string()
  }).index('by_course_module', ['courseId', 'moduleId', 'createdAt']),

  courseBuilds: defineTable({
    requestId: v.id('courseRequests'),
    sources: v.optional(v.array(v.any())),
    map: v.optional(v.any()),
    updatedAt: v.number()
  }).index('by_request', ['requestId']),

  checkRuns: defineTable({
    requestId: v.id('courseRequests'),
    moduleId: v.string(),
    attempt: v.number(),
    checkId: v.string(),
    version: v.string(),
    mode: checkMode,
    pass: v.boolean(),
    problems: v.array(v.object({ where: v.string(), message: v.string() })),
    fixNote: v.string()
  }).index('by_module_attempt', ['requestId', 'moduleId', 'attempt']),

  generationEvents: defineTable({
    courseId: v.id('courses'),
    message: v.string(),
    level: v.union(v.literal('info'), v.literal('warn'), v.literal('error'))
  }).index('by_course', ['courseId']),

  desktopPairings: defineTable({
    pairingHash: v.string(),
    oneTimeToken: v.string(),
    expiresAt: v.number()
  })
    .index('by_hash', ['pairingHash'])
    .index('by_expiry', ['expiresAt']),

  conceptMedia: defineTable({
    conceptKey: v.string(),
    topic: v.string(),
    conceptName: v.string(),
    conceptId: v.string(),
    videoCandidates: v.optional(v.any()),
    articleCandidates: v.optional(v.any()),
    videos: v.optional(v.any()),
    articles: v.optional(v.any()),
    fetchedAt: v.number(),
    quotaUnits: v.number()
  }).index('by_concept_key', ['conceptKey']),

  finderQuota: defineTable({
    day: v.string(),
    conceptKey: v.string(),
    call: v.union(v.literal('search'), v.literal('videos'), v.literal('commentThreads'), v.literal('channels')),
    calls: v.number(),
    units: v.number()
  }).index('by_day', ['day'])
});
