import { useEffect, useRef } from 'react';

import { CoursePaneContent } from './CoursePaneContent';
import { focusChatComposer } from './paneDom';
import { useEscapeToClose, usePaneCourse, useSheetDrag } from './paneHooks';

import type { ChatListRow } from '../../convex/lib/types';

interface CoursePaneProps {
  row: ChatListRow;
  moduleParam: string;
  isSheet: boolean;
  isClosing: boolean;
  onSelectModule: (moduleParam: string) => void;
  onClose: () => void;
}

export const CoursePane = ({ row, moduleParam, isSheet, isClosing, onSelectModule, onClose }: CoursePaneProps) => {
  const course = usePaneCourse(row);
  const paneRef = useRef<HTMLElement>(null);
  const drag = useSheetDrag(onClose);
  useEscapeToClose(!isClosing, onClose);
  useEffect(() => {
    paneRef.current?.focus({ preventScroll: true });
    return focusChatComposer;
  }, []);
  return (
    <section
      ref={paneRef}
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
        course={course}
        moduleParam={moduleParam}
        isSheet={isSheet}
        onSelectModule={onSelectModule}
        onClose={onClose}
      />
    </section>
  );
};
