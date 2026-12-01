import { readStatusLabel } from './labels';
import { isCourseReady } from './paneParams';

import type { ChatListRow } from '../../convex/lib/types';

interface ChatCourseStartCardProps {
  row: ChatListRow;
}

export const ChatCourseStartCard = ({ row }: ChatCourseStartCardProps) => {
  if (!row.course || isCourseReady(row)) return null;
  return (
    <article className={`ccard ccard-${row.course.status.kind}`}>
      <div className="ccard-head">
        <h3 className="ccard-title">{row.title}</h3>
        <span className="ccard-state">{readStatusLabel(row.course.status)}</span>
      </div>
    </article>
  );
};
