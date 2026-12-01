import { readCourseBySlug } from './chatCourses';
import { findActivity, saveConceptActivity } from './mastery';
import { readGeneratedLearnerCourseId } from './lib/courseCards';
import { hasRetiredProgress, readCheckConceptIds, readConvertedCheckId } from './lib/courseConversion';
import { readConvertedCourseMeta } from './lib/courseConversion';
import { renameRetiredProgress } from './lib/courseConversion';
import { COURSE_REQUEST_STAGES } from './lib/courseRequests';
import { pickFreeCourseSlug } from './lib/slug';

import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import type { ConvertedCourse, CourseLearner, RetiredCourse, RetiredCourseUse } from './lib/types';

function isLearnerRow(row: { userId?: string }, learner: CourseLearner): boolean {
  return row.userId === undefined || row.userId === learner.ownerId;
}

function uniqueRows<Row extends { _id: string }>(rows: Row[]): Row[] {
  return [...new Map(rows.map((row) => [row._id, row])).values()];
}

async function findConvertedCourse(
  context: QueryCtx,
  ownerId: string,
  retiredCourseId: string
): Promise<Doc<'courses'> | null> {
  const courses = await context.db
    .query('courses')
    .withIndex('by_owner', (indexRange) => indexRange.eq('ownerId', ownerId))
    .collect();
  return courses.find((course) => course.retiredCourseId === retiredCourseId) ?? null;
}

async function listRetiredChats(context: QueryCtx, ownerId: string, retiredCourseId: string) {
  const sameSlugCourse = await readCourseBySlug(context, retiredCourseId);
  if (sameSlugCourse?.ownerId === ownerId) return [];
  return context.db
    .query('chats')
    .withIndex('by_owner_course', (indexRange) => indexRange.eq('ownerId', ownerId).eq('courseId', retiredCourseId))
    .collect();
}

async function listProgressRows(context: QueryCtx, learner: CourseLearner, retiredCourseId: string) {
  const userRows = await context.db
    .query('progress')
    .withIndex('by_user', (indexRange) => indexRange.eq('userId', learner.ownerId))
    .collect();
  const deviceRows = await context.db
    .query('progress')
    .withIndex('by_device', (indexRange) => indexRange.eq('deviceId', learner.deviceId))
    .collect();
  return uniqueRows([...userRows, ...deviceRows]).filter(
    (row) =>
      isLearnerRow(row, learner) &&
      (hasRetiredProgress(row.done, retiredCourseId) || hasRetiredProgress(row.challenges, retiredCourseId))
  );
}

async function listMasteryRows(context: QueryCtx, learner: CourseLearner, courseId: string) {
  const userRows = await context.db
    .query('mastery')
    .withIndex('by_user', (indexRange) => indexRange.eq('userId', learner.ownerId).eq('courseId', courseId))
    .collect();
  const deviceRows = await context.db
    .query('mastery')
    .withIndex('by_device', (indexRange) => indexRange.eq('deviceId', learner.deviceId).eq('courseId', courseId))
    .collect();
  return uniqueRows([...userRows, ...deviceRows]).filter((row) => isLearnerRow(row, learner));
}

async function listActivityRows(context: QueryCtx, learner: CourseLearner, courseId: string) {
  const userRows = await context.db
    .query('conceptActivity')
    .withIndex('by_user', (indexRange) => indexRange.eq('userId', learner.ownerId).eq('courseId', courseId))
    .collect();
  const deviceRows = await context.db
    .query('conceptActivity')
    .withIndex('by_device', (indexRange) => indexRange.eq('deviceId', learner.deviceId).eq('courseId', courseId))
    .collect();
  return uniqueRows([...userRows, ...deviceRows]).filter((row) => isLearnerRow(row, learner));
}

async function readRetiredCourseUse(
  context: QueryCtx,
  learner: CourseLearner,
  retiredCourseId: string
): Promise<RetiredCourseUse> {
  const { ownerId } = learner;
  const ownedRequests = await context.db
    .query('courseRequests')
    .withIndex('by_owner', (indexRange) => indexRange.eq('ownerId', ownerId))
    .collect();
  const ownedCourses = await context.db
    .query('courses')
    .withIndex('by_owner', (indexRange) => indexRange.eq('ownerId', ownerId))
    .collect();
  const chats = await listRetiredChats(context, ownerId, retiredCourseId);
  const isSlugTaken = ownedCourses.some((course) => course.slug === retiredCourseId);
  return {
    chats,
    progressRows: await listProgressRows(context, learner, retiredCourseId),
    masteryRows: await listMasteryRows(context, learner, retiredCourseId),
    activityRows: await listActivityRows(context, learner, retiredCourseId),
    answerRows: await context.db
      .query('quickCheckAnswers')
      .withIndex('by_user', (indexRange) => indexRange.eq('userId', ownerId).eq('courseId', retiredCourseId))
      .collect(),
    askRows: await context.db
      .query('asks')
      .withIndex('by_user_module', (indexRange) => indexRange.eq('userId', ownerId).eq('courseId', retiredCourseId))
      .collect(),
    subCourseRequests: isSlugTaken
      ? []
      : ownedRequests.filter((request) => request.parent?.courseId === retiredCourseId),
    subCourses: isSlugTaken ? [] : ownedCourses.filter((course) => course.parentCourseId === retiredCourseId)
  };
}

function isUsed(use: RetiredCourseUse): boolean {
  return Object.values(use).some((rows) => rows.length > 0);
}

async function createConvertedCourse(
  context: MutationCtx,
  ownerId: string,
  retiredCourse: RetiredCourse
): Promise<Doc<'courses'>> {
  const updatedAt = Date.now();
  const slug = await pickFreeCourseSlug(context, retiredCourse.topic);
  const requestId = await context.db.insert('courseRequests', {
    ownerId,
    topic: retiredCourse.topic,
    status: 'published',
    stepsDone: COURSE_REQUEST_STAGES,
    origin: 'chat',
    updatedAt
  });
  await context.db.insert('courseBuilds', { requestId, map: retiredCourse.map, updatedAt });
  const courseId = await context.db.insert('courses', {
    slug,
    ownerId,
    topic: retiredCourse.topic,
    kind: retiredCourse.pack.kind,
    status: 'ready',
    meta: readConvertedCourseMeta(retiredCourse, slug),
    challengesStatus: 'ready',
    retiredCourseId: retiredCourse.id
  });
  for (const [index, pack] of retiredCourse.pack.modules.entries())
    await context.db.insert('courseModules', {
      courseId,
      n: index + 1,
      status: 'ready',
      outline: { id: pack.id, title: pack.title, summary: pack.summary },
      pack,
      attempts: 0
    });
  await context.db.patch(requestId, { courseId });
  const course = await context.db.get(courseId);
  if (!course) throw new Error('The converted course was not saved');
  return course;
}

async function findCourseRequest(context: QueryCtx, ownerId: string, course: Doc<'courses'>) {
  const requests = await context.db
    .query('courseRequests')
    .withIndex('by_course', (indexRange) => indexRange.eq('courseId', course._id))
    .collect();
  return requests.find((request) => request.ownerId === ownerId) ?? null;
}

async function linkChats(
  context: MutationCtx,
  retiredCourse: RetiredCourse,
  course: Doc<'courses'>,
  retiredChats: Doc<'chats'>[]
): Promise<Id<'chats'>> {
  for (const chat of retiredChats) await context.db.patch(chat._id, { courseId: course.slug });
  const courseChat = await context.db
    .query('chats')
    .withIndex('by_owner_course', (indexRange) => indexRange.eq('ownerId', course.ownerId).eq('courseId', course.slug))
    .first();
  const request = await findCourseRequest(context, course.ownerId, course);
  const chatId =
    courseChat?._id ??
    (await context.db.insert('chats', {
      ownerId: course.ownerId,
      title: retiredCourse.pack.title,
      courseId: course.slug,
      updatedAt: Date.now()
    }));
  if (request && !request.chatId) {
    await context.db.patch(request._id, { chatId });
    const chat = await context.db.get(chatId);
    if (chat && !chat.requestId) await context.db.patch(chatId, { requestId: request._id });
  }
  return chatId;
}

async function moveQuizAttempts(context: MutationCtx, retiredCourseId: string, course: Doc<'courses'>) {
  const chats = await context.db
    .query('chats')
    .withIndex('by_owner_course', (indexRange) => indexRange.eq('ownerId', course.ownerId).eq('courseId', course.slug))
    .collect();
  for (const chat of chats) {
    const attempts = await context.db
      .query('quizAttempts')
      .withIndex('by_chat', (indexRange) => indexRange.eq('chatId', chat._id))
      .collect();
    for (const attempt of attempts)
      if (attempt.courseId === retiredCourseId)
        await context.db.patch(attempt._id, { courseId: readGeneratedLearnerCourseId(course.slug) });
  }
}

async function findMastery(context: QueryCtx, row: Doc<'mastery'>, learnerCourseId: string) {
  const { userId, deviceId, conceptId } = row;
  if (userId === undefined)
    return context.db
      .query('mastery')
      .withIndex('by_device', (indexRange) =>
        indexRange.eq('deviceId', deviceId).eq('courseId', learnerCourseId).eq('conceptId', conceptId)
      )
      .first();
  return context.db
    .query('mastery')
    .withIndex('by_user', (indexRange) =>
      indexRange.eq('userId', userId).eq('courseId', learnerCourseId).eq('conceptId', conceptId)
    )
    .first();
}

async function moveMastery(context: MutationCtx, rows: Doc<'mastery'>[], learnerCourseId: string) {
  for (const row of rows) {
    if (await findMastery(context, row, learnerCourseId)) await context.db.delete(row._id);
    else await context.db.patch(row._id, { courseId: learnerCourseId });
  }
}

async function moveActivity(
  context: MutationCtx,
  rows: Doc<'conceptActivity'>[],
  retiredCourse: RetiredCourse,
  learnerCourseId: string
) {
  for (const row of rows)
    await context.db.patch(row._id, {
      courseId: learnerCourseId,
      subjectId: readConvertedCheckId(retiredCourse, row.subjectId)
    });
}

async function moveAnswers(
  context: MutationCtx,
  rows: Doc<'quickCheckAnswers'>[],
  retiredCourse: RetiredCourse,
  learnerCourseId: string
): Promise<Doc<'quickCheckAnswers'>[]> {
  const moved: Doc<'quickCheckAnswers'>[] = [];
  for (const row of rows) {
    const checkId = readConvertedCheckId(retiredCourse, row.checkId);
    const taken = await context.db
      .query('quickCheckAnswers')
      .withIndex('by_user', (indexRange) =>
        indexRange.eq('userId', row.userId).eq('courseId', learnerCourseId).eq('checkId', checkId)
      )
      .first();
    if (taken) {
      await context.db.delete(row._id);
      continue;
    }
    await context.db.patch(row._id, { courseId: learnerCourseId, checkId });
    moved.push({ ...row, courseId: learnerCourseId, checkId });
  }
  return moved;
}

async function recordAnswersAsActivity(
  context: MutationCtx,
  learner: CourseLearner,
  answers: Doc<'quickCheckAnswers'>[],
  retiredCourse: RetiredCourse
) {
  const conceptIds = readCheckConceptIds(retiredCourse);
  const activityLearner = { deviceId: learner.deviceId, userId: learner.ownerId };
  for (const answer of answers) {
    const conceptId = conceptIds.get(answer.checkId);
    if (!conceptId) continue;
    if (await findActivity(context, activityLearner, answer.courseId, answer.checkId)) continue;
    await saveConceptActivity(context, activityLearner, {
      courseId: answer.courseId,
      moduleId: answer.moduleId,
      conceptId,
      subjectId: answer.checkId,
      detail: { kind: 'quizAnswer', choice: answer.choice, isCorrect: answer.isCorrect }
    });
  }
}

async function moveProgress(
  context: MutationCtx,
  rows: Doc<'progress'>[],
  retiredCourseId: string,
  learnerCourseId: string
) {
  for (const row of rows)
    await context.db.patch(row._id, {
      done: renameRetiredProgress(row.done, retiredCourseId, learnerCourseId),
      challenges: renameRetiredProgress(row.challenges, retiredCourseId, learnerCourseId),
      updatedAt: Date.now()
    });
}

async function moveSubCourses(context: MutationCtx, use: RetiredCourseUse, slug: string) {
  for (const request of use.subCourseRequests)
    if (request.parent) await context.db.patch(request._id, { parent: { ...request.parent, courseId: slug } });
  for (const subCourse of use.subCourses) await context.db.patch(subCourse._id, { parentCourseId: slug });
}

export async function convertRetiredCourse(
  context: MutationCtx,
  learner: CourseLearner,
  retiredCourse: RetiredCourse
): Promise<ConvertedCourse | null> {
  const existing = await findConvertedCourse(context, learner.ownerId, retiredCourse.id);
  const use = await readRetiredCourseUse(context, learner, retiredCourse.id);
  if (!existing && !isUsed(use)) return null;
  const course = existing ?? (await createConvertedCourse(context, learner.ownerId, retiredCourse));
  const learnerCourseId = readGeneratedLearnerCourseId(course.slug);
  const chatId = await linkChats(context, retiredCourse, course, use.chats);
  await moveQuizAttempts(context, retiredCourse.id, course);
  await moveMastery(context, use.masteryRows, learnerCourseId);
  await moveActivity(context, use.activityRows, retiredCourse, learnerCourseId);
  const movedAnswers = await moveAnswers(context, use.answerRows, retiredCourse, learnerCourseId);
  await recordAnswersAsActivity(context, learner, movedAnswers, retiredCourse);
  for (const row of use.askRows) await context.db.patch(row._id, { courseId: learnerCourseId });
  await moveProgress(context, use.progressRows, retiredCourse.id, learnerCourseId);
  await moveSubCourses(context, use, course.slug);
  return { retiredCourseId: retiredCourse.id, learnerCourseId, slug: course.slug, chatId };
}

export async function convertRetiredCourses(
  context: MutationCtx,
  learner: CourseLearner,
  retiredCourses: RetiredCourse[]
): Promise<ConvertedCourse[]> {
  const converted: ConvertedCourse[] = [];
  for (const retiredCourse of retiredCourses) {
    const convertedCourse = await convertRetiredCourse(context, learner, retiredCourse);
    if (convertedCourse) converted.push(convertedCourse);
  }
  return converted;
}
