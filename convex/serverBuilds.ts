import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalMutation } from './_generated/server';
import { WATCHDOG_MS } from './generate/state';
import { rateLimiter } from './rateLimits';
import { isServerBuildable, isUnclaimed, readServerBuildDelay } from './lib/serverBuilds';
import { pickFreeCourseSlug } from './lib/slug';
import { readSpendDecisionForUser } from './usage';

import type { Id } from './_generated/dataModel';
import type { MutationCtx } from './_generated/server';
import type { CourseRequestOrigin, ServerBuildOutcome } from './lib/types';

export async function scheduleServerBuild(
  context: MutationCtx,
  requestId: Id<'courseRequests'>,
  origin: CourseRequestOrigin
): Promise<void> {
  if (!isServerBuildable(origin)) return;
  await scheduleAfter(context, requestId, readServerBuildDelay());
}

async function scheduleAfter(context: MutationCtx, requestId: Id<'courseRequests'>, delay: number): Promise<void> {
  await context.db.patch(requestId, { serverBuildAt: Date.now() + delay });
  await context.scheduler.runAfter(delay, internal.serverBuilds.buildIfUnclaimed, { requestId });
}

const SPEND_RETRY_DELAY_MS = 60 * 60 * 1000;

async function readRateLimitWait(context: MutationCtx, ownerId: string): Promise<number | null> {
  const daily = await rateLimiter.limit(context, 'generateCourseDaily', { key: ownerId });
  if (!daily.ok) return daily.retryAfter ?? 3_600_000;
  const global = await rateLimiter.limit(context, 'generateCourseGlobal');
  if (!global.ok) return global.retryAfter ?? 60_000;
  return null;
}

export async function takeOverUnclaimedRequest(
  context: MutationCtx,
  requestId: Id<'courseRequests'>
): Promise<ServerBuildOutcome> {
  const request = await context.db.get(requestId);
  if (!request) return { kind: 'missing' };
  if (!isUnclaimed(request)) return { kind: 'claimed' };

  const decision = await readSpendDecisionForUser(context, request.ownerId);
  const wait = decision.kind === 'allowed' ? await readRateLimitWait(context, request.ownerId) : SPEND_RETRY_DELAY_MS;
  if (wait !== null) {
    await scheduleAfter(context, request._id, wait);
    return { kind: 'deferred', retryAfterMs: wait };
  }

  const slug = await pickFreeCourseSlug(context, request.topic);
  const courseId = await context.db.insert('courses', {
    slug,
    ownerId: request.ownerId,
    topic: request.topic,
    kind: 'concept',
    status: 'queued',
    ...(request.parent ? { parentCourseId: request.parent.courseId } : {})
  });
  await context.db.insert('generationEvents', {
    courseId,
    message: 'No Claude picked this up, so Deeply is building it',
    level: 'info'
  });
  await context.db.patch(request._id, { courseId, isServerBuilt: true, status: 'writing', updatedAt: Date.now() });
  if (request.chatId) await context.db.patch(request.chatId, { courseId: slug, updatedAt: Date.now() });
  await context.scheduler.runAfter(0, internal.generate.actions.plan, { courseId });
  await context.scheduler.runAfter(WATCHDOG_MS, internal.generate.state.watchdog, { courseId });
  return { kind: 'started', courseId, slug };
}

export const buildIfUnclaimed = internalMutation({
  args: { requestId: v.id('courseRequests') },
  handler: (context, { requestId }) => takeOverUnclaimedRequest(context, requestId)
});
