import { builtinCourses } from '../courses';
import { ExpandedFrame } from '../expanded/ExpandedFrame';
import { CourseRoutes } from './CourseRoutes';
import { fromBuiltin } from './model';
import { NotFound } from './NotFound';

import type { CourseSection } from '../types';

export function BuiltinCourseScreen({ courseID, section }: { courseID: string; section?: CourseSection }) {
  const course = builtinCourses.find((candidate) => candidate.id === courseID);
  if (!course) {
    return (
      <ExpandedFrame title="Course">
        <NotFound what="course" back="/" />
      </ExpandedFrame>
    );
  }
  return (
    <CourseRoutes
      course={fromBuiltin(course)}
      section={section}
      opening={{ kind: 'builtin', courseId: course.id, title: course.title }}
    />
  );
}
