import { useEffect, useMemo, useRef } from 'react';

import { LessonContext, useLessonState } from '../engine/lesson';
import { setProgressNamespace } from '../engine/progress';
import { readThemedStyle, useBrandFonts } from '../engine/theme';
import { deviceId } from '../platform/convexClient';
import { ModulePage } from '../platform/CoursePages';
import { openCourseLinkInPane } from './paneDom';

import type { ShellCourse } from '../platform/model';

interface CoursePaneReaderProps {
  course: ShellCourse;
  moduleId: string;
  onOpenModule: (moduleId: string) => void;
}

export const CoursePaneReader = ({ course, moduleId, onOpenModule }: CoursePaneReaderProps) => {
  const learnerDeviceID = useMemo(deviceId, []);
  const scrollRef = useRef<HTMLDivElement>(null);
  const style = useMemo(() => readThemedStyle(course.brand), [course.brand]);
  useBrandFonts(course.brand);
  setProgressNamespace(course.id);
  const lesson = useLessonState({
    courseId: course.id,
    basePath: course.base,
    moduleId,
    modules: course.modules,
    deviceId: learnerDeviceID
  });
  const scrolledModuleRef = useRef(moduleId);
  useEffect(() => {
    if (scrolledModuleRef.current === moduleId) return;
    scrolledModuleRef.current = moduleId;
    scrollRef.current?.scrollTo({ top: 0 });
  }, [moduleId]);
  return (
    <div
      ref={scrollRef}
      className="themed cpane-read"
      style={style}
      onClickCapture={(event) => openCourseLinkInPane(event, course.base, onOpenModule)}
    >
      <LessonContext.Provider value={lesson}>
        <ModulePage course={course} moduleId={moduleId} />
      </LessonContext.Provider>
    </div>
  );
};
