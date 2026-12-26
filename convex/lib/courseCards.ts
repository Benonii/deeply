import { v } from 'convex/values';

import { COURSE_REQUEST_STAGES } from './courseRequests';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import type { CourseCardFilter, CourseCardStatus, CoursePickup } from './types';
import type { CourseCardView, CourseModuleProgress, CourseRequestProgress } from './types';
import type { CourseRequestStage } from './types';

export const courseCardFilter = v.union(v.literal('all'), v.literal('building'), v.literal('ready'));

export const CARD_LIMIT = 24;

const COURSE_STATUS_STAGES: Record<Doc<'courses'>['status'], CourseRequestStage> = {
  queued: 'queued',
  planning: 'mapping',
  writing: 'writing',
  ready: 'published',
  failed: 'queued'
};

const GENERATED_LEARNER_COURSE_PREFIX = 'g-';

const STAGE_IN_PROGRESS: Record<CourseRequestStage, CourseRequestStage> = {
  queued: 'researching',
  researching: 'mapping',
  mapping: 'writing',
  writing: 'writing',
  checking: 'published',
  published: 'published'
};

export function readGeneratedLearnerCourseId(slug: string): string {
  return `${GENERATED_LEARNER_COURSE_PREFIX}${slug}`;
}

export function isGeneratedLearnerCourseId(learnerCourseId: string): boolean {
  return learnerCourseId.startsWith(GENERATED_LEARNER_COURSE_PREFIX);
}

function readStepsBefore(stage: CourseRequestStage): CourseRequestStage[] {
  return COURSE_REQUEST_STAGES.slice(0, COURSE_REQUEST_STAGES.indexOf(stage));
}

function readConceptIds(pack: unknown): string[] {
  if (typeof pack !== 'object' || pack === null || !('conceptIds' in pack)) return [];
  const conceptIds: unknown = pack.conceptIds;
  if (!Array.isArray(conceptIds)) return [];
  return conceptIds.filter((entry): entry is string => typeof entry === 'string');
}

async function countCourseModules(context: QueryCtx, courseId: Id<'courses'>): Promise<CourseModuleProgress> {
  const courseModules = await context.db
    .query('courseModules')
    .withIndex('by_course', (indexRange) => indexRange.eq('courseId', courseId))
    .collect();
  const conceptIds = new Set<string>();
  for (const courseModule of courseModules) {
    for (const conceptId of readConceptIds(courseModule.pack)) conceptIds.add(conceptId);
  }
  return {
    total: courseModules.length,
    ready: courseModules.filter((courseModule) => courseModule.status === 'ready').length,
    conceptCount: conceptIds.size
  };
}

export async function readCourseModuleProgress(
  context: QueryCtx,
  course: Doc<'courses'>
): Promise<CourseModuleProgress> {
  return course.moduleProgress ?? (await countCourseModules(context, course._id));
}

export async function saveCourseModuleProgress(context: MutationCtx, courseId: Id<'courses'>): Promise<void> {
  await context.db.patch(courseId, { moduleProgress: await countCourseModules(context, courseId) });
}

export function readCourseText(course: Doc<'courses'>): { title: string; tagline: string } {
  const meta = course.meta;
  if (typeof meta !== 'object' || meta === null) return { title: course.topic, tagline: '' };
  const title = 'title' in meta && typeof meta.title === 'string' ? meta.title : course.topic;
  const tagline = 'tagline' in meta && typeof meta.tagline === 'string' ? meta.tagline : '';
  return { title, tagline };
}

function readBuildStage({ status, pdfReading }: Pick<Doc<'courses'>, 'status' | 'pdfReading'>): CourseRequestStage {
  if (!pdfReading || status === 'writing') return COURSE_STATUS_STAGES[status];
  return pdfReading.pagesRead < pdfReading.pageCount ? 'researching' : 'mapping';
}

export function readCourseStatus(course: Doc<'courses'>): CourseCardStatus {
  if (course.status === 'ready') return { kind: 'ready' };
  if (course.status === 'failed') return { kind: 'failed', reason: course.error ?? null };
  const stage = readBuildStage(course);
  return { kind: 'building', stage, stepsDone: readStepsBefore(stage) };
}

function isWaitingForPickup(request: CourseRequestProgress): boolean {
  return request.status === 'queued' && request.origin === 'chat' && request.size !== 'brief';
}

export function readRequestCardStatus(request: CourseRequestProgress): CourseCardStatus {
  if (request.status === 'failed') return { kind: 'failed', reason: request.error ?? null };
  if (request.status === 'published') return { kind: 'ready' };
  const stage = isWaitingForPickup(request) ? 'queued' : STAGE_IN_PROGRESS[request.status];
  return { kind: 'building', stage, stepsDone: readStepsBefore(stage) };
}

function readLinkedCourseStatus(request: Doc<'courseRequests'>, course: Doc<'courses'> | null): CourseCardStatus {
  if (course?.status === 'failed') return { kind: 'failed', reason: course.error ?? null };
  if (course && request.isServerBuilt) return readCourseStatus(course);
  return readRequestCardStatus(request);
}

export function readCoursePickup(request: Doc<'courseRequests'>, course: Doc<'courses'> | null): CoursePickup | null {
  if (course?.pdfReading) return { kind: 'builtFromPDF', ...course.pdfReading };
  if (request.isServerBuilt) return { kind: 'builtByDeeply' };
  if (request.size === 'brief')
    return request.status === 'published' || request.status === 'failed' ? null : { kind: 'writingBrief' };
  if (!isWaitingForPickup(request) || request.stepsDone.length > 0) return null;
  return { kind: 'waitingForClaude', serverBuildAt: request.serverBuildAt ?? null };
}

export function toRequestCard(
  request: Doc<'courseRequests'>,
  course: Doc<'courses'> | null,
  modules: CourseModuleProgress | null
): CourseCardView {
  const courseText = course ? readCourseText(course) : null;
  return {
    key: request._id,
    title: courseText?.title ?? request.topic,
    tagline: courseText?.tagline || request.goal || '',
    status: readLinkedCourseStatus(request, course),
    href: course && course.status !== 'failed' ? `/g/${course.slug}` : null,
    origin: request.origin,
    requestId: request._id,
    modules,
    pickup: readCoursePickup(request, course),
    createdAt: request._creationTime,
    updatedAt: request.updatedAt
  };
}

export function toCourseCard(course: Doc<'courses'>, modules: CourseModuleProgress): CourseCardView {
  const courseText = readCourseText(course);
  return {
    key: course._id,
    title: courseText.title,
    tagline: courseText.tagline,
    status: readCourseStatus(course),
    href: course.status === 'failed' ? null : `/g/${course.slug}`,
    origin: null,
    requestId: null,
    modules,
    pickup: null,
    createdAt: course._creationTime,
    updatedAt: course._creationTime
  };
}

export function keepCard(card: CourseCardView, filter: CourseCardFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'ready') return card.status.kind === 'ready';
  return card.status.kind === 'building';
}
