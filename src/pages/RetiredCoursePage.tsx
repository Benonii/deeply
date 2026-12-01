'use client';

import { ClientOnly } from '../components/ClientOnly';
import { RetiredCourseRedirect } from '../platform/RetiredCourseRedirect';

import type { CourseRouteParameters } from '../types';

interface RetiredCoursePageProps {
  params: CourseRouteParameters;
}

export const RetiredCoursePage = ({ params }: RetiredCoursePageProps) => (
  <ClientOnly>
    <RetiredCourseRedirect courseId={params.course} moduleId={params.module} />
  </ClientOnly>
);
