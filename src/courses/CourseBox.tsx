import { ChevronDown } from 'lucide-react';
import { Link } from '@farm.js/core/client';

import { CourseMark, readCourseColorStyle } from '../chat/CourseMark';
import { CourseProgressRing } from '../chat/CourseProgressRing';
import { readChatPath } from '../lib/routes';
import { formatUpdatedTime, readCoursePercent, readCourseSubtitle } from './courseList';

import type { ChatListRow } from '../../convex/lib/types';
import type { ShownCourseEntry } from './courseList';

interface CourseProgressProps {
  row: ChatListRow;
}

const CourseProgress = ({ row }: CourseProgressProps) => {
  const statusKind = row.course?.status.kind;
  const percent = readCoursePercent(row);
  return (
    <span className="course-row-progress">
      {statusKind === 'building' && <span className="chat-item-spinner" title="Building" aria-hidden />}
      {percent !== null && <CourseProgressRing percent={percent} />}
    </span>
  );
};

interface SubCourseRowProps {
  row: ChatListRow;
  now: number;
}

const SubCourseRow = ({ row, now }: SubCourseRowProps) => (
  <li className="course-row is-sub-course" style={readCourseColorStyle(row.course)}>
    <Link className="course-row-link" href={readChatPath(String(row.id))}>
      <CourseMark title={row.title} course={row.course} isSubCourse />
      <span className="course-row-main">
        <span className="course-row-title">{row.title}</span>
      </span>
      <span className="course-row-opened">{formatUpdatedTime(row.updatedAt, now)}</span>
      <CourseProgress row={row} />
    </Link>
  </li>
);

interface CourseBoxProps {
  entry: ShownCourseEntry;
  isExpanded: boolean;
  now: number;
  onToggle: (chatId: string) => void;
}

export const CourseBox = ({ entry, isExpanded, now, onToggle }: CourseBoxProps) => {
  const { row, subCourses, visibleSubCourses } = entry;
  const chatId = String(row.id);
  const updatedTime = formatUpdatedTime(row.updatedAt, now);
  const statusKind = row.course?.status.kind ?? 'ready';
  return (
    <li
      className={`course-row is-course is-${statusKind} ${isExpanded ? 'is-expanded' : ''}`}
      style={readCourseColorStyle(row.course)}
    >
      <Link className="course-row-link" href={readChatPath(chatId)}>
        <CourseMark title={row.title} course={row.course} />
        <span className="course-row-main">
          <span className="course-row-title">{row.title}</span>
          <span className="course-row-subtitle">
            {readCourseSubtitle(row, subCourses.length)}
            <span className="course-row-subtitle-opened">, {updatedTime}</span>
          </span>
        </span>
        <span className="course-row-opened">{updatedTime}</span>
        <CourseProgress row={row} />
      </Link>
      {visibleSubCourses.length > 0 && (
        <>
          <button
            className="course-row-expand"
            type="button"
            aria-expanded={isExpanded}
            aria-controls={`course-subs-${chatId}`}
            aria-label={`${isExpanded ? 'Hide' : 'Show'} sub-courses of ${row.title}`}
            onClick={() => onToggle(chatId)}
          >
            <ChevronDown aria-hidden />
          </button>
          <div className="course-sub-panel" id={`course-subs-${chatId}`} inert={!isExpanded}>
            <ul className="course-sub-list">
              {visibleSubCourses.map((subCourse) => (
                <SubCourseRow key={String(subCourse.id)} row={subCourse} now={now} />
              ))}
            </ul>
          </div>
        </>
      )}
    </li>
  );
};

export const CourseBoxSkeleton = () => (
  <li className="course-row is-course is-skeleton" aria-hidden>
    <span className="course-row-link">
      <span className="chat-item-mark skel-fill" />
      <span className="course-row-main">
        <span className="skel skel-text course-skeleton-title" />
        <span className="skel skel-text course-skeleton-subtitle" />
      </span>
      <span className="skel skel-text course-skeleton-opened" />
      <span className="course-row-progress">
        <span className="skel-fill course-skeleton-ring" />
      </span>
    </span>
  </li>
);
