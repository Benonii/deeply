import { CourseProgressRing } from '../chat/CourseProgressRing';
import { readCoursePercent } from './courseList';

import type { ChatListRow } from '../../convex/lib/types';

interface CourseProgressProps {
  row: ChatListRow;
}

export const CourseProgress = ({ row }: CourseProgressProps) => {
  const statusKind = row.course?.status.kind;
  const percent = readCoursePercent(row);
  return (
    <span className="course-row-progress">
      {statusKind === 'building' && <span className="chat-item-spinner" title="Building" aria-hidden />}
      {percent !== null && <CourseProgressRing percent={percent} />}
    </span>
  );
};
