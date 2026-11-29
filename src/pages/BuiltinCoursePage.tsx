'use client';

import { ClientOnly } from '../components/ClientOnly';
import { readCourseSection } from '../lib/routes';
import { BuiltinCourseScreen } from '../platform/BuiltinCourseScreen';

import type { CourseRouteParameters } from '../types';

interface BuiltinCoursePageProps {
  params: CourseRouteParameters;
}

export const BuiltinCoursePage = ({ params }: BuiltinCoursePageProps) => (
  <ClientOnly>
    <BuiltinCourseScreen courseID={params.course} section={readCourseSection(params)} />
  </ClientOnly>
);
