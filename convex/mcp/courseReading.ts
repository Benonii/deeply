import { collectTermNames, writeCourseMarkdown, writeModuleMarkdown } from '../lib/courseMarkdown';

import type { CourseMarkdownSource, OwnedCourseSummary } from '../lib/types';

export const COURSE_MARKDOWN_MAX_LENGTH = 60_000;

export function describeOwnedCourses(courses: OwnedCourseSummary[]): string {
  if (courses.length === 0) return 'No courses yet.';
  return courses
    .map(
      (course) =>
        `- ${course.slug}: ${course.title} (${course.status}, ${course.readyModuleCount} of ${course.moduleCount} modules ready)`
    )
    .join('\n');
}

function describeOutline(course: CourseMarkdownSource): string {
  return [...course.modules]
    .sort((first, second) => first.n - second.n)
    .map((courseModule) => `${courseModule.n}. ${courseModule.title} (${courseModule.status})`)
    .join('\n');
}

export function writeCourseReading(course: CourseMarkdownSource, slug: string): string {
  const markdown = writeCourseMarkdown(course);
  if (markdown.length <= COURSE_MARKDOWN_MAX_LENGTH) return markdown;
  return [
    `# ${course.title}`,
    `This course is ${markdown.length} characters as Markdown, more than the ${COURSE_MARKDOWN_MAX_LENGTH} one read returns. Read it one module at a time with read_course_module and courseSlug "${slug}".`,
    '',
    'Modules:',
    describeOutline(course)
  ].join('\n');
}

export function writeModuleReading(course: CourseMarkdownSource, moduleNumber: number): string | null {
  const courseModule = course.modules.find((candidate) => candidate.n === moduleNumber);
  if (!courseModule) return null;
  return `# ${course.title}\n\n${writeModuleMarkdown(courseModule, collectTermNames(course.modules))}\n`;
}

export function describeMissingModule(course: CourseMarkdownSource, moduleNumber: number): string {
  return `The course has no module ${moduleNumber}. Its modules are:\n${describeOutline(course)}`;
}
