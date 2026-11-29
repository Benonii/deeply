import { useEffect, useRef, useState } from 'react';

import { CoursePaneContent } from './CoursePaneContent';
import { focusChatComposer } from './paneDom';
import { useEscapeToClose, usePaneCourse, useSheetDrag } from './paneHooks';

import type { ChatListRow } from '../../convex/lib/types';
import type { PaneSectionTarget } from '../types';

interface CoursePaneProps {
  row: ChatListRow;
  moduleParameter: string;
  isSheet: boolean;
  isClosing: boolean;
  sectionTarget: PaneSectionTarget | null;
  onSectionShown: () => void;
  onSelectModule: (moduleParameter: string) => void;
  onClose: () => void;
}

export const CoursePane = ({
  row,
  moduleParameter,
  isSheet,
  isClosing,
  sectionTarget,
  onSectionShown,
  onSelectModule,
  onClose
}: CoursePaneProps) => {
  const course = usePaneCourse(row);
  const [quizModuleId, setQuizModuleId] = useState<string | null>(null);
  const [shownTarget, setShownTarget] = useState(sectionTarget);
  if (shownTarget !== sectionTarget) {
    setShownTarget(sectionTarget);
    if (sectionTarget) setQuizModuleId(null);
  }
  const paneReference = useRef<HTMLElement>(null);
  const drag = useSheetDrag(onClose);
  useEscapeToClose(!isClosing, onClose);
  useEffect(() => {
    paneReference.current?.focus({ preventScroll: true });
    return focusChatComposer;
  }, []);
  return (
    <section
      ref={paneReference}
      className={`cpane ${isSheet ? 'cpane-sheet' : 'cpane-split'} ${isClosing ? 'is-closing' : ''}`}
      tabIndex={-1}
      {...(isSheet ? { role: 'dialog', 'aria-modal': true } : { role: 'region' })}
      aria-label={course ? course.title : 'Course'}
      style={drag.style}
    >
      {isSheet && (
        <div className="cpane-grab" {...drag.handlers}>
          <span className="cpane-grab-bar" aria-hidden />
        </div>
      )}
      <CoursePaneContent
        chatId={row.id}
        course={course}
        moduleParameter={moduleParameter}
        isSheet={isSheet}
        quizModuleId={quizModuleId}
        sectionTarget={sectionTarget}
        onSectionShown={onSectionShown}
        onSelectModule={onSelectModule}
        onOpenQuiz={setQuizModuleId}
        onClose={onClose}
      />
    </section>
  );
};
