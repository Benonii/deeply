import { v } from 'convex/values';
import { internalMutation, mutation, query, type QueryCtx, type MutationCtx } from './_generated/server';
import { internal } from './_generated/api';
import { currentUser } from './auth';
import { rateLimiter } from './rateLimits';
import { isAdminUser } from './lib/admin';
import { paintCourseBrand } from './lib/brand';
import { readCourseModuleProgress } from './lib/courseCards';
import { COST } from './lib/pricing';
import { pickFreeCourseSlug } from './lib/slug';
import { parseRepoUrl } from './generate/github';
import { WATCHDOG_MS } from './generate/state';

import type { Id } from './_generated/dataModel';

async function userId(context: QueryCtx | MutationCtx): Promise<string | null> {
  const user = await currentUser(context);
  return user ? String(user._id) : null;
}

async function moduleCounts(context: QueryCtx, courseId: Id<'courses'>) {
  const progress = await readCourseModuleProgress(context, courseId);
  return { moduleCount: progress.total, readyModules: progress.ready };
}

export const getBySlug = query({
  args: { slug: v.string() },
  handler: async (context, { slug }) => {
    const course = await context.db
      .query('courses')
      .withIndex('by_slug', (indexRange) => indexRange.eq('slug', slug))
      .unique();
    const me = await userId(context);
    if (!course || !me || course.ownerId !== me) return null;
    const courseModules = await context.db
      .query('courseModules')
      .withIndex('by_course', (indexRange) => indexRange.eq('courseId', course._id))
      .collect();
    return {
      course: {
        id: course._id,
        slug: course.slug,
        status: course.status,
        topic: course.topic,
        kind: course.kind,
        repo: course.repo ?? null,
        meta: course.meta ?? null,
        error: course.error ?? null,
        challengesStatus: course.challengesStatus ?? null,
        parentCourseId: course.parentCourseId ?? null,
        size: course.size ?? null,
        createdAt: course._creationTime
      },
      modules: courseModules.map((courseModule) => ({
        n: courseModule.n,
        status: courseModule.status,
        outline: courseModule.outline,
        pack: courseModule.pack ?? null,
        error: courseModule.error ?? null,
        unverified: courseModule.unverified === true
      }))
    };
  }
});

export const myCourses = query({
  args: {},
  handler: async (context) => {
    const me = await userId(context);
    if (!me) return [];
    const rows = await context.db
      .query('courses')
      .withIndex('by_owner', (indexRange) => indexRange.eq('ownerId', me))
      .order('desc')
      .take(50);
    const courseCards = [];
    for (const course of rows) {
      courseCards.push({
        slug: course.slug,
        title: course.meta?.title ?? course.topic,
        topic: course.topic,
        kind: course.kind,
        status: course.status,
        ...(await moduleCounts(context, course._id)),
        createdAt: course._creationTime
      });
    }
    return courseCards;
  }
});

export const events = query({
  args: { courseId: v.id('courses') },
  handler: async (context, { courseId }) => {
    const me = await userId(context);
    const course = await context.db.get(courseId);
    if (!course || !me || course.ownerId !== me) return [];
    const rows = await context.db
      .query('generationEvents')
      .withIndex('by_course', (indexRange) => indexRange.eq('courseId', courseId))
      .order('desc')
      .take(50);
    return rows
      .reverse()
      .map((event) => ({ id: event._id, at: event._creationTime, message: event.message, level: event.level }));
  }
});

type CreateResult =
  | { status: 'ok'; slug: string }
  | { status: 'auth' }
  | { status: 'credits'; needed: number }
  | { status: 'rate'; retryAfterMs: number }
  | { status: 'invalid'; message: string };

const createCourseArguments = {
  topic: v.string(),
  kind: v.union(v.literal('concept'), v.literal('repo')),
  repoUrl: v.optional(v.string())
};

export const create = mutation({
  args: createCourseArguments,
  handler: async (context, input): Promise<CreateResult> => {
    const me = await userId(context);
    if (!me) return { status: 'auth' };
    return startCourse(context, me, input);
  }
});

export const createForUser = internalMutation({
  args: { userId: v.string(), ...createCourseArguments },
  handler: (context, { userId, ...courseInput }) => startCourse(context, userId, courseInput)
});

async function startCourse(
  context: MutationCtx,
  me: string,
  courseInput: { topic: string; kind: 'concept' | 'repo'; repoUrl?: string }
): Promise<CreateResult> {
  let topic = courseInput.topic.trim().replace(/\s+/g, ' ');
  let repo: { owner: string; name: string } | null = null;
  if (courseInput.kind === 'repo') {
    repo = parseRepoUrl(courseInput.repoUrl ?? courseInput.topic);
    if (!repo)
      return { status: 'invalid', message: 'Enter a GitHub repository URL like https://github.com/owner/name.' };
    if (topic.length < 3 || /github\.com/.test(topic)) topic = `${repo.owner}/${repo.name}`;
  }
  if (topic.length < 3 || topic.length > 200)
    return { status: 'invalid', message: 'The topic must be 3 to 200 characters.' };

  const isAdmin = await isAdminUser(context, me);
  if (!isAdmin) {
    const perUser = await rateLimiter.check(context, 'generateCourse', { key: me });
    if (!perUser.ok) return { status: 'rate', retryAfterMs: perUser.retryAfter ?? 60_000 };
    const daily = await rateLimiter.check(context, 'generateCourseDaily', { key: me });
    if (!daily.ok) return { status: 'rate', retryAfterMs: daily.retryAfter ?? 3_600_000 };
  }
  const global = await rateLimiter.check(context, 'generateCourseGlobal');
  if (!global.ok) return { status: 'rate', retryAfterMs: global.retryAfter ?? 60_000 };

  const slug = await pickFreeCourseSlug(context, topic);

  const chargeReference = `course:${slug}:${Date.now()}`;
  const charged = await context.runMutation(internal.wallet.charge, {
    userId: me,
    kind: 'generateCourse',
    ref: chargeReference
  });
  if (!chargeOk(charged)) return { status: 'credits', needed: COST.generateCourse };
  if (!isAdmin) {
    await rateLimiter.limit(context, 'generateCourse', { key: me });
    await rateLimiter.limit(context, 'generateCourseDaily', { key: me });
  }
  await rateLimiter.limit(context, 'generateCourseGlobal');

  const courseId = await context.db.insert('courses', {
    slug,
    ownerId: me,
    topic,
    kind: courseInput.kind,
    repo: repo ? { ...repo, sha: '' } : undefined,
    status: 'queued',
    chargeRef: chargeReference
  });
  await context.db.insert('generationEvents', {
    courseId,
    message: `Queued: ${topic} (${COST.generateCourse} credits)`,
    level: 'info'
  });
  await context.scheduler.runAfter(0, internal.generate.actions.plan, { courseId });
  await context.scheduler.runAfter(WATCHDOG_MS, internal.generate.state.watchdog, { courseId });
  return { status: 'ok', slug };
}

function chargeOk(chargeResult: unknown): boolean {
  if (typeof chargeResult === 'boolean') return chargeResult;
  if (chargeResult && typeof chargeResult === 'object' && 'ok' in chargeResult)
    return Boolean((chargeResult as { ok: unknown }).ok);
  return chargeResult !== null && chargeResult !== undefined;
}

export const remove = mutation({
  args: { slug: v.string() },
  handler: async (context, { slug }) => {
    const me = await userId(context);
    const course = await context.db
      .query('courses')
      .withIndex('by_slug', (indexRange) => indexRange.eq('slug', slug))
      .unique();
    if (!course || !me || course.ownerId !== me) throw new Error('Not your course');
    for (const courseModule of await context.db
      .query('courseModules')
      .withIndex('by_course', (indexRange) => indexRange.eq('courseId', course._id))
      .collect())
      await context.db.delete(courseModule._id);
    for (const event of await context.db
      .query('generationEvents')
      .withIndex('by_course', (indexRange) => indexRange.eq('courseId', course._id))
      .collect())
      await context.db.delete(event._id);
    if (course.context) await context.storage.delete(course.context);
    await context.db.delete(course._id);
  }
});

export const setPalette = mutation({
  args: { slug: v.string(), paletteIndex: v.number() },
  handler: async (context, { slug, paletteIndex }) => {
    const me = await userId(context);
    const course = await context.db
      .query('courses')
      .withIndex('by_slug', (indexRange) => indexRange.eq('slug', slug))
      .unique();
    if (!course || !me || course.ownerId !== me) throw new Error('Not your course');
    const meta = course.meta ?? {};
    const brand = paintCourseBrand(meta.brand, meta.title ?? course.topic, paletteIndex);
    if (!brand) throw new Error('Pick one of the course colors');
    await context.db.patch(course._id, { meta: { ...meta, brand } });
  }
});
