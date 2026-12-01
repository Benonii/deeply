import type { CourseMeta } from './courseSchema';
import type { RetiredCourse } from './types';

export const UNPREFIXED_PROGRESS_COURSE_ID = 'convex';

function readRetiredKeySuffix(key: string, retiredCourseId: string): string | null {
  if (key.startsWith(`${retiredCourseId}:`)) return key.slice(retiredCourseId.length + 1);
  if (retiredCourseId === UNPREFIXED_PROGRESS_COURSE_ID && !key.includes(':')) return key;
  return null;
}

export function hasRetiredProgress(record: Record<string, boolean>, retiredCourseId: string): boolean {
  return Object.keys(record).some((key) => readRetiredKeySuffix(key, retiredCourseId) !== null);
}

export function renameRetiredProgress(
  record: Record<string, boolean>,
  retiredCourseId: string,
  learnerCourseId: string
): Record<string, boolean> {
  const renamed: Record<string, boolean> = {};
  for (const [key, isMarked] of Object.entries(record)) {
    const suffix = readRetiredKeySuffix(key, retiredCourseId);
    const renamedKey = suffix === null ? key : `${learnerCourseId}:${suffix}`;
    renamed[renamedKey] = renamed[renamedKey] === true || isMarked;
  }
  return renamed;
}

export function readConvertedCheckId(retiredCourse: RetiredCourse, checkId: string): string {
  return retiredCourse.checkIdRenames[checkId] ?? checkId;
}

export function readCheckConceptIds(retiredCourse: RetiredCourse): Map<string, string> {
  const conceptIds = new Map<string, string>();
  for (const pack of retiredCourse.pack.modules)
    for (const section of pack.sections)
      for (const [index, block] of section.blocks.entries())
        if (block.type === 'check' && block.conceptId)
          conceptIds.set(`check:${pack.id}/${section.id}/${index}`, block.conceptId);
  return conceptIds;
}

export function readConvertedCourseMeta(retiredCourse: RetiredCourse, slug: string): CourseMeta {
  const { title, tagline, summary, kind, brand, challenges, codeRefs, schemaVersion } = retiredCourse.pack;
  return {
    id: slug,
    title,
    tagline,
    summary,
    kind,
    brand,
    challenges,
    ...(codeRefs ? { codeRefs } : {}),
    schemaVersion
  };
}

export function findRetiredCourse(retiredCourses: RetiredCourse[], courseId: string): RetiredCourse | null {
  return retiredCourses.find((retiredCourse) => retiredCourse.id === courseId) ?? null;
}
