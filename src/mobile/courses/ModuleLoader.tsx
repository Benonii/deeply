import { useRouteParams } from '@farm.js/native';

import { PageNotice } from '../components/PageNotice';
import { CourseLoader } from './CourseLoader';

import type { ReactNode } from 'react';
import type { ShellCourse, ShellModule } from '../../platform/model';

interface ShownModule {
  course: ShellCourse;
  courseModule: ShellModule;
  slug: string;
}

interface ModuleLoaderProps {
  children: (shownModule: ShownModule) => ReactNode;
}

export const ModuleLoader = ({ children }: ModuleLoaderProps) => {
  const { course, module: moduleId } = useRouteParams();
  const slug = String(course);
  return (
    <CourseLoader slug={slug}>
      {(shownCourse) => {
        const courseModule = shownCourse.modules.find((candidate) => candidate.id === moduleId);
        if (!courseModule) return <PageNotice title="This module is not there" />;
        return children({ course: shownCourse, courseModule, slug });
      }}
    </CourseLoader>
  );
};
