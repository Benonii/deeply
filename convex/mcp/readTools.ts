import { internal } from '../_generated/api';
import { describeMissingModule, describeOwnedCourses, writeCourseReading, writeModuleReading } from './courseReading';
import { defineAgentTool } from './server';
import { listCoursesInput, readCourseInput, readCourseModuleInput } from './validators';

import type { AgentTool } from './types';

const UNKNOWN_COURSE = 'No course with that slug for this account. Call list_courses to see yours.';

const listCourses = defineAgentTool({
  name: 'list_courses',
  title: 'List courses',
  description:
    'List the courses this account owns, newest first: slug, title, status and how many modules are ready. Use a slug with read_course or read_course_module.',
  inputSchema: listCoursesInput,
  run: async (_input, { actionContext, userId }) => {
    const courses = await actionContext.runQuery(internal.courseReads.listForOwner, { ownerId: userId });
    return { status: 'ok', text: describeOwnedCourses(courses) };
  }
});

const readCourse = defineAgentTool({
  name: 'read_course',
  title: 'Read a whole course',
  description:
    'Read what a course teaches, as Markdown: every module with its sections, diagrams as steps, quizzes with answers, and its glossary. A very large course returns its module list instead, to read with read_course_module.',
  inputSchema: readCourseInput,
  run: async ({ courseSlug }, { actionContext, userId }) => {
    const course = await actionContext.runQuery(internal.courseReads.readForOwner, {
      ownerId: userId,
      slug: courseSlug
    });
    if (!course) return { status: 'failed', message: UNKNOWN_COURSE };
    return { status: 'ok', text: writeCourseReading(course, courseSlug) };
  }
});

const readCourseModule = defineAgentTool({
  name: 'read_course_module',
  title: 'Read one module of a course',
  description: 'Read one module of a course as Markdown, by its number.',
  inputSchema: readCourseModuleInput,
  run: async ({ courseSlug, moduleNumber }, { actionContext, userId }) => {
    const course = await actionContext.runQuery(internal.courseReads.readForOwner, {
      ownerId: userId,
      slug: courseSlug
    });
    if (!course) return { status: 'failed', message: UNKNOWN_COURSE };
    const text = writeModuleReading(course, moduleNumber);
    if (text === null) return { status: 'failed', message: describeMissingModule(course, moduleNumber) };
    return { status: 'ok', text };
  }
});

export const READ_TOOLS: readonly AgentTool[] = [listCourses, readCourse, readCourseModule];
