import type { ReactNode } from 'react';

interface CoursesNoticeProps {
  title: string;
  text: string;
  action?: ReactNode;
}

export const CoursesNotice = ({ title, text, action }: CoursesNoticeProps) => (
  <div className="courses-notice">
    <p className="courses-notice-title">{title}</p>
    <p className="chat-note">{text}</p>
    {action}
  </div>
);
