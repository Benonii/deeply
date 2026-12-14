import { ChevronDown } from 'lucide-react';
import { Link } from '@farm.js/core/client';

import { CourseMark, readCourseColorStyle } from '../chat/CourseMark';
import { readChatPath } from '../lib/routes';
import { formatUpdatedTime, readCourseSubtitle } from './courseList';
import { CourseProgress } from './CourseProgress';
import { SubCourseRow } from './SubCourseRow';

import type { ShownCourseEntry } from '../types';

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
