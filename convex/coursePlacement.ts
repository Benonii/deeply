import { internal } from './_generated/api';
import { WATCHDOG_MS } from './generate/state';
import { isAdminUser } from './lib/admin';
import { COST } from './lib/pricing';
import { pickFreeCourseSlug } from './lib/slug';
import { rateLimiter } from './rateLimits';

import type { MutationCtx } from './_generated/server';
import type { CoursePlacement, CourseRefusal, NewCourse } from './lib/types';

async function readRateRefusal(context: MutationCtx, ownerId: string, isAdmin: boolean): Promise<CourseRefusal | null> {
  if (!isAdmin) {
    const perUser = await rateLimiter.check(context, 'generateCourse', { key: ownerId });
    if (!perUser.ok) return { status: 'rate', retryAfterMs: perUser.retryAfter ?? 60_000 };
    const daily = await rateLimiter.check(context, 'generateCourseDaily', { key: ownerId });
    if (!daily.ok) return { status: 'rate', retryAfterMs: daily.retryAfter ?? 3_600_000 };
  }
  const global = await rateLimiter.check(context, 'generateCourseGlobal');
  return global.ok ? null : { status: 'rate', retryAfterMs: global.retryAfter ?? 60_000 };
}

async function countAgainstLimits(context: MutationCtx, ownerId: string, isAdmin: boolean): Promise<void> {
  if (!isAdmin) {
    await rateLimiter.limit(context, 'generateCourse', { key: ownerId });
    await rateLimiter.limit(context, 'generateCourseDaily', { key: ownerId });
  }
  await rateLimiter.limit(context, 'generateCourseGlobal');
}

function chargeOk(chargeResult: unknown): boolean {
  if (typeof chargeResult === 'boolean') return chargeResult;
  if (chargeResult && typeof chargeResult === 'object' && 'ok' in chargeResult)
    return Boolean((chargeResult as { ok: unknown }).ok);
  return chargeResult !== null && chargeResult !== undefined;
}

export async function placeCourse(
  context: MutationCtx,
  ownerId: string,
  { topic, kind, repo }: NewCourse
): Promise<CoursePlacement> {
  const isAdmin = await isAdminUser(context, ownerId);
  const refusal = await readRateRefusal(context, ownerId, isAdmin);
  if (refusal) return refusal;

  const slug = await pickFreeCourseSlug(context, topic);
  const chargeReference = `course:${slug}:${Date.now()}`;
  const charged = await context.runMutation(internal.wallet.charge, {
    userId: ownerId,
    kind: 'generateCourse',
    ref: chargeReference
  });
  if (!chargeOk(charged)) return { status: 'credits', needed: COST.generateCourse };
  await countAgainstLimits(context, ownerId, isAdmin);

  const courseId = await context.db.insert('courses', {
    slug,
    ownerId,
    topic,
    kind,
    repo: repo ? { ...repo, sha: '' } : undefined,
    status: 'queued',
    chargeRef: chargeReference
  });
  await context.db.insert('generationEvents', {
    courseId,
    message: `Queued: ${topic} (${COST.generateCourse} credits)`,
    level: 'info'
  });
  await context.scheduler.runAfter(WATCHDOG_MS, internal.generate.state.watchdog, { courseId });
  return { status: 'ok', courseId, slug };
}
