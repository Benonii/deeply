import { builtinCourses } from '../courses';
import { useConvexClient } from './convexClient';
import { CourseChatOpener } from './CourseChatOpener';
import { CourseRoutes } from './CourseRoutes';
import { fromBuiltin } from './model';
import { NotFoundScreen } from './Shell';

import type { CourseSection } from '../types';

export function BuiltinCourseScreen({ courseID, section }: { courseID: string; section?: CourseSection }) {
  const client = useConvexClient();
  const course = builtinCourses.find((candidate) => candidate.id === courseID);
  if (!course) return <NotFoundScreen />;
  return (
    <>
      {client && <CourseChatOpener kind="builtin" courseId={course.id} title={course.title} />}
      <CourseRoutes course={fromBuiltin(course)} section={section} />
    </>
  );
}
