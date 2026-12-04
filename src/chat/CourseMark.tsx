import { CornerDownRight, MessageSquare } from 'lucide-react';

import { readCourseIcon } from './courseIcons';
import { readChatInitials } from './chatRows';
import { readCourseMarkColor } from '../engine/theme';

import type { CSSProperties } from 'react';
import type { ChatCourseState } from '../../convex/lib/types';

interface CourseMarkProps {
  title: string;
  course: ChatCourseState | null;
  isSubCourse?: boolean;
}

export const CourseMark = ({ title, course, isSubCourse = false }: CourseMarkProps) => {
  if (!course) {
    return (
      <span className="chat-item-mark is-chat" aria-hidden>
        <MessageSquare className="chat-item-mark-icon" />
      </span>
    );
  }
  const CourseIcon = isSubCourse ? CornerDownRight : readCourseIcon(title);
  return (
    <span className="chat-item-mark" aria-hidden>
      {CourseIcon ? (
        <CourseIcon className="chat-item-mark-icon" />
      ) : (
        <span className="chat-item-mark-letter">{readChatInitials(title).slice(0, 1)}</span>
      )}
      {course.status.kind !== 'ready' && <span className={`chat-item-dot is-${course.status.kind}`} />}
    </span>
  );
};

export function readCourseColorStyle(course: ChatCourseState | null): CSSProperties | undefined {
  return course?.accent ? ({ '--course-color': readCourseMarkColor(course.accent) } as CSSProperties) : undefined;
}
