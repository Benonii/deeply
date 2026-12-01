import { GraduationCap } from 'lucide-react';

import { PaneResources } from './PaneResources';
import { usePaneControl } from './paneControl';
import { usePaneCourse } from './paneHooks';
import { isCourseReady } from './paneParams';

import type { ChatListRow } from '../../convex/lib/types';

interface ChatHeaderCourseActionsProps {
  row: ChatListRow;
}

export const ChatHeaderCourseActions = ({ row }: ChatHeaderCourseActionsProps) => {
  const { openPane, isPaneOpen } = usePaneControl();
  const course = usePaneCourse(isCourseReady(row) ? row : undefined);
  if (isPaneOpen || !course) return null;
  return (
    <div className="chat-head-actions">
      <button
        className="chat-head-open"
        type="button"
        aria-label="Open course"
        data-tooltip="Open course"
        onClick={() => openPane()}
      >
        <GraduationCap size={17} strokeWidth={1.75} aria-hidden />
      </button>
      <PaneResources modules={course.modules} />
    </div>
  );
};
