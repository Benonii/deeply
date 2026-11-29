import { builtinCourses } from '../courses';
import { readStatusLabel } from './labels';
import { usePaneControl } from './paneControl';
import { isCourseReady } from './paneParams';

import type { ChatListRow } from '../../convex/lib/types';

interface ChatCourseStartCardProps {
  row: ChatListRow;
}

function readBuiltinTagline(row: ChatListRow): string {
  if (row.course?.kind !== 'builtin') return '';
  return builtinCourses.find((course) => course.id === row.courseId)?.tagline ?? '';
}

export const ChatCourseStartCard = ({ row }: ChatCourseStartCardProps) => {
  const { openPane } = usePaneControl();
  const tagline = readBuiltinTagline(row);
  if (!row.course) return null;
  return (
    <article className={`ccard ccard-${row.course.status.kind}`}>
      <div className="ccard-head">
        <h3 className="ccard-title">{row.title}</h3>
        <span className="ccard-state">{readStatusLabel(row.course.status)}</span>
      </div>
      {tagline && <p className="ccard-tag">{tagline}</p>}
      {isCourseReady(row) && (
        <div className="ccard-foot">
          <button className="btn primary ccard-open" type="button" onClick={() => openPane()}>
            Open course
          </button>
        </div>
      )}
    </article>
  );
};
