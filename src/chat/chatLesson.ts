import { useCallback, useMemo } from 'react';

import { NO_LESSON } from '../engine/lesson';
import { buildTermIndex } from '../engine/lessonIndex';
import { useParentCourseLinks } from '../platform/generatedCourseHooks';
import { usePaneControl } from './paneControl';
import { openCourseLinkInPane } from './paneDom';
import { usePaneCourse } from './paneHooks';
import { formatPaneModuleParameter } from './paneParams';

import type { MouseEvent } from 'react';
import type { ChatListRow } from '../../convex/lib/types';
import type { LessonState } from '../types';

const TERM_LINK_SELECTOR = '.term-ref-back';

export function useChatLesson(row: ChatListRow | undefined) {
  const course = usePaneCourse(row);
  const parentCourse = useParentCourseLinks(course?.parentCourseId);
  const { openPane } = usePaneControl();
  const lesson = useMemo(
    (): LessonState =>
      course
        ? {
            ...NO_LESSON,
            courseId: course.id,
            basePath: course.base,
            terms: buildTermIndex(course.modules, parentCourse)
          }
        : NO_LESSON,
    [course, parentCourse]
  );
  const openCourseLink = useCallback(
    (event: MouseEvent) => {
      const isTermLink = event.target instanceof Element && event.target.closest(TERM_LINK_SELECTOR) !== null;
      if (!course || !isTermLink) return;
      openCourseLinkInPane(event, course.base, (moduleId) => {
        const index = course.modules.findIndex((courseModule) => courseModule.id === moduleId);
        openPane(formatPaneModuleParameter(Math.max(index, 0)));
      });
    },
    [course, openPane]
  );
  return { lesson, openCourseLink, course };
}
