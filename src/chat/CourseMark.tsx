import { MessageSquare } from 'lucide-react';

import { readCourseIcon } from './courseIcons';
import { readChatInitials } from './chatRows';

import type { CSSProperties } from 'react';
import type { ChatCourseState } from '../../convex/lib/types';

interface CourseMarkProps {
  title: string;
  course: ChatCourseState | null;
  parentTitle?: string | null;
}

export const CourseMark = ({ title, course, parentTitle = null }: CourseMarkProps) => {
  if (!course) {
    return (
      <span className="chat-item-mark is-chat" aria-hidden>
        <MessageSquare className="chat-item-mark-icon" />
      </span>
    );
  }
  const CourseIcon = readCourseIcon(title, parentTitle);
  return (
    <span className="chat-item-mark" aria-hidden>
      {CourseIcon ? (
        <CourseIcon className="chat-item-mark-icon" />
      ) : (
        <span className="chat-item-mark-letter">{readChatInitials(title).slice(0, 1)}</span>
      )}
      <span className={`chat-item-dot is-${course.status.kind}`} />
    </span>
  );
};

export function readCourseColorStyle(course: ChatCourseState | null): CSSProperties | undefined {
  return course?.accent ? ({ '--course-color': course.accent } as CSSProperties) : undefined;
}
