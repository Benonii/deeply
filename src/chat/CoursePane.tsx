import { MessageSquare } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { useMediaQuery } from '../lib/hooks';

import { ErrorBoundary } from '../platform/ErrorBoundary';

import { CoursePaneContent } from './CoursePaneContent';
import { CoursePaneLoading } from './CoursePaneLoading';
import { PHONE_MEDIA_QUERY } from './layout';
import { usePaneControl } from './paneControl';
import { focusChatComposerOnFinePointer } from './paneDom';
import { useEscapeToClose, usePaneCourse, useSheetDrag } from './paneHooks';

import type { ChatListRow } from '../../convex/lib/types';
import type { PaneSectionTarget } from '../types';

interface CoursePaneProps {
  row: ChatListRow | undefined;
  moduleParameter: string;
  isSheet: boolean;
  isClosing: boolean;
  sectionTarget: PaneSectionTarget | null;
  onSectionShown: () => void;
  onSelectModule: (moduleParameter: string) => void;
  onClose: () => void;
}

function readTargetQuiz(target: PaneSectionTarget | null): string | null {
  return target?.isInQuiz ? target.moduleId : null;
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
  const [quizModuleId, setQuizModuleId] = useState(readTargetQuiz(sectionTarget));
  const [shownTarget, setShownTarget] = useState(sectionTarget);
  if (shownTarget !== sectionTarget) {
    setShownTarget(sectionTarget);
    if (sectionTarget) setQuizModuleId(readTargetQuiz(sectionTarget));
  }
  const paneReference = useRef<HTMLElement>(null);
  const isPhone = useMediaQuery(PHONE_MEDIA_QUERY);
  const { isChatDocked, toggleChatDock } = usePaneControl();
  const dragHandlers = useSheetDrag(onClose, !isClosing);
  useEscapeToClose(!isClosing, onClose);
  useEffect(() => {
    paneReference.current?.focus({ preventScroll: true });
    return focusChatComposerOnFinePointer;
  }, []);
  return (
    <section
      ref={paneReference}
      className={`cpane ${isSheet ? 'cpane-sheet' : 'cpane-split'} ${isClosing ? 'is-closing' : ''}`}
      tabIndex={-1}
      {...(isSheet ? { role: 'dialog', 'aria-modal': true } : { role: 'region' })}
      aria-label={course ? course.title : 'Course'}
      {...(isSheet ? dragHandlers : {})}
    >
      {isSheet && (
        <div className="cpane-grab">
          <span className="cpane-grab-bar" aria-hidden />
        </div>
      )}
      <ErrorBoundary
        resetKey={moduleParameter}
        fallback={
          <div className="cpane-message">
            <p>This module can't be shown right now.</p>
            <button className="btn ghost" type="button" onClick={onClose}>
              Back to the chat
            </button>
          </div>
        }
      >
        {row ? (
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
        ) : (
          <CoursePaneLoading isSheet={isSheet} />
        )}
      </ErrorBoundary>
      {isSheet && isPhone && !isChatDocked && course && (
        <button className="cpane-ask" type="button" onClick={toggleChatDock}>
          <MessageSquare size={16} strokeWidth={1.75} aria-hidden />
          <span>Ask about this module</span>
        </button>
      )}
    </section>
  );
};
