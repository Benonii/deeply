import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';
import type { CourseRequestOrigin } from './types';

const DEFAULT_SERVER_BUILD_DELAY_MS = 30 * 60 * 1000;

export const SERVER_BUILT_REFUSAL =
  'Deeply built this course itself because no Claude picked it up in time. Nothing was changed. Call start_course to build your own version.';

export const SERVER_BUILD_NOTE = 'Deeply is building this course itself. There is nothing for you to do.';

export function readServerBuildDelay(): number {
  const configuredSeconds = Number(process.env.SERVER_BUILD_DELAY_SECONDS);
  return Number.isFinite(configuredSeconds) && configuredSeconds > 0
    ? configuredSeconds * 1000
    : DEFAULT_SERVER_BUILD_DELAY_MS;
}

export function isServerBuildable(origin: CourseRequestOrigin): boolean {
  return origin === 'chat';
}

export function isUnclaimed(request: Doc<'courseRequests'>): boolean {
  return (
    request.status === 'queued' &&
    request.stepsDone.length === 0 &&
    request.courseId === undefined &&
    request.isServerBuilt !== true
  );
}

export async function settleServerBuiltRequest(
  context: MutationCtx,
  courseId: Id<'courses'>,
  outcome: { status: 'published' } | { status: 'failed'; error: string }
): Promise<void> {
  const request = await context.db
    .query('courseRequests')
    .withIndex('by_course', (indexRange) => indexRange.eq('courseId', courseId))
    .first();
  if (!request?.isServerBuilt) return;
  await context.db.patch(request._id, {
    status: outcome.status,
    ...(outcome.status === 'failed' ? { error: outcome.error } : {}),
    updatedAt: Date.now()
  });
}
