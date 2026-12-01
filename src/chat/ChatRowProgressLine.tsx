import { readChatRowProgress } from './chatRows';

import type { ChatCourseState } from '../../convex/lib/types';

interface ChatRowProgressLineProps {
  course: ChatCourseState;
}

export const ChatRowProgressLine = ({ course }: ChatRowProgressLineProps) => {
  const progress = readChatRowProgress(course);
  return (
    <span className={`chat-item-meta chat-item-${course.status.kind}`}>
      <span className="chat-item-state">
        <span>{progress.label}</span>
        {progress.detail && <span>{progress.detail}</span>}
      </span>
      {progress.percent !== null && (
        <span className="chat-item-bar" aria-hidden>
          <span style={{ width: `${progress.percent}%` }} />
        </span>
      )}
    </span>
  );
};
