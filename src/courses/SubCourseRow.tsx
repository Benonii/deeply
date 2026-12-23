import { Link } from '@farm.js/core/client';

import { CourseMark, readCourseColorStyle } from '../chat/CourseMark';
import { readChatPath } from '../lib/routes';
import { formatUpdatedTime } from './courseList';
import { CourseProgress } from './CourseProgress';

import type { ChatListRow } from '../../convex/lib/types';

interface SubCourseRowProps {
  row: ChatListRow;
  now: number;
}

export const SubCourseRow = ({ row, now }: SubCourseRowProps) => (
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
