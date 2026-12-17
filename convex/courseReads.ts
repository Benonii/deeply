import { v } from 'convex/values';

import { internalQuery } from './_generated/server';
import { listCourseModules } from './courseBuilds';
import { readCourseText } from './lib/courseCards';
import { ModulePack } from './lib/courseSchema';

import type { Doc } from './_generated/dataModel';
import type { QueryCtx } from './_generated/server';
import type { CourseMarkdownSource, ModuleMarkdownSource, OwnedCourseSummary } from './lib/types';

const LIST_LIMIT = 50;

function readTextField(source: unknown, field: string): string {
  if (source === null || typeof source !== 'object' || !(field in source)) return '';
  const fieldText = (source as Record<string, unknown>)[field];
  return typeof fieldText === 'string' ? fieldText : '';
}

function toModuleSource(courseModule: Doc<'courseModules'>): ModuleMarkdownSource {
  const parsedPack = ModulePack.safeParse(courseModule.pack);
  const details = parsedPack.success ? parsedPack.data : courseModule.outline;
  return {
    n: courseModule.n,
    title: readTextField(details, 'title') || `Module ${courseModule.n}`,
    summary: readTextField(details, 'summary'),
    status: courseModule.status,
    isUnverified: courseModule.unverified === true,
    ...(parsedPack.success ? { pack: parsedPack.data } : {})
  };
}

async function loadOwnedCourse(context: QueryCtx, ownerId: string, slug: string): Promise<Doc<'courses'> | null> {
  const course = await context.db
    .query('courses')
    .withIndex('by_slug', (indexRange) => indexRange.eq('slug', slug))
    .unique();
  return course?.ownerId === ownerId ? course : null;
}

export const listForOwner = internalQuery({
  args: { ownerId: v.string() },
  handler: async (context, { ownerId }): Promise<OwnedCourseSummary[]> => {
    const courses = await context.db
      .query('courses')
      .withIndex('by_owner', (indexRange) => indexRange.eq('ownerId', ownerId))
      .order('desc')
      .take(LIST_LIMIT);
    const summaries: OwnedCourseSummary[] = [];
    for (const course of courses) {
      const courseModules = await listCourseModules(context, course._id);
      summaries.push({
        slug: course.slug,
        title: readCourseText(course).title,
        status: course.status,
        readyModuleCount: courseModules.filter((courseModule) => courseModule.status === 'ready').length,
        moduleCount: courseModules.length
      });
    }
    return summaries;
  }
});

export const readForOwner = internalQuery({
  args: { ownerId: v.string(), slug: v.string() },
  handler: async (context, { ownerId, slug }): Promise<CourseMarkdownSource | null> => {
    const course = await loadOwnedCourse(context, ownerId, slug);
    if (!course) return null;
    const { title, tagline } = readCourseText(course);
    const courseModules = await listCourseModules(context, course._id);
    return {
      title,
      tagline,
      summary: readTextField(course.meta, 'summary'),
      modules: courseModules.map(toModuleSource)
    };
  }
});
