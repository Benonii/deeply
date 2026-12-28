import { useEffect, useMemo, useRef } from 'react';

import { LearningHostContext } from '../engine/learningHost';
import { LessonContext, useLessonState } from '../engine/lesson';
import { setProgressNamespace } from '../engine/progress';
import { readThemedStyle, useBrandFonts } from '../engine/theme';
import { deviceId } from '../platform/browserLearner';
import { ModulePage } from '../platform/CoursePages';
import { PaneQuiz } from './PaneQuiz';
import { readNextModule } from './paneQuizResult';
import { useChatSpotScroll } from './chatSpotHooks';
import { openCourseLinkInPane } from './paneDom';
import { useParentCourseLinks } from '../platform/generatedCourseHooks';
import { usePaneLearningHost } from './paneLearning';
import { useReadingPosition, useSectionTarget } from './paneReading';

import type { ShellCourse } from '../platform/model';
import type { PaneSectionTarget } from '../types';

interface CoursePaneReaderProps {
  chatId: string;
  course: ShellCourse;
  moduleId: string;
  isSheet: boolean;
  quizModuleId: string | null;
  sectionTarget: PaneSectionTarget | null;
  onSectionShown: () => void;
  onOpenModule: (moduleId: string) => void;
  onOpenQuiz: (moduleId: string | null) => void;
  onClose: () => void;
}

export const CoursePaneReader = ({
  chatId,
  course,
  moduleId,
  isSheet,
  quizModuleId,
  sectionTarget,
  onSectionShown,
  onOpenModule,
  onOpenQuiz,
  onClose
}: CoursePaneReaderProps) => {
  const learnerDeviceID = deviceId();
  const scrollReference = useRef<HTMLDivElement>(null);
  const style = useMemo(() => readThemedStyle(course.brand), [course.brand]);
  useBrandFonts(course.brand);
  setProgressNamespace(course.id);
  const parentCourse = useParentCourseLinks(course.parentCourseId);
  const lesson = useLessonState({
    courseId: course.id,
    basePath: course.base,
    moduleId,
    modules: course.modules,
    deviceId: learnerDeviceID,
    parentCourse
  });
  const host = usePaneLearningHost({ chatId, course, moduleId, isSheet, onOpenQuiz, onClose });
  const pack = course.modules.find((courseModule) => courseModule.id === moduleId)?.pack;
  const isQuizShown = Boolean(host.quiz && pack && quizModuleId === moduleId);
  const scrolledViewReference = useRef(`${moduleId}:${isQuizShown}`);
  useEffect(() => {
    const view = `${moduleId}:${isQuizShown}`;
    if (scrolledViewReference.current === view) return;
    scrolledViewReference.current = view;
    scrollReference.current?.scrollTo({ top: 0 });
  }, [moduleId, isQuizShown]);
  useReadingPosition(scrollReference, chatId, course, moduleId);
  useChatSpotScroll(scrollReference, chatId, `pane:${moduleId}`);
  useSectionTarget(scrollReference, moduleId, sectionTarget, onSectionShown);
  return (
    <div
      ref={scrollReference}
      className="themed cpane-read"
      style={style}
      onClickCapture={(event) => openCourseLinkInPane(event, course.base, onOpenModule)}
    >
      <LessonContext.Provider value={lesson}>
        <LearningHostContext.Provider value={host}>
          {isQuizShown && pack ? (
            <PaneQuiz
              chatId={chatId}
              courseId={course.id}
              pack={pack}
              latestResult={host.quiz?.readResult(pack.id) ?? null}
              nextModule={readNextModule(course.modules, moduleId)}
              onOpenModule={onOpenModule}
              onSent={() => (isSheet ? onClose() : undefined)}
              onBack={() => onOpenQuiz(null)}
            />
          ) : (
            <ModulePage course={course} moduleId={moduleId} />
          )}
        </LearningHostContext.Provider>
      </LessonContext.Provider>
    </div>
  );
};
