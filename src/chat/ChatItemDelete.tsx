import { useState } from 'react';

import { ChatDeleteDialog } from './ChatDeleteDialog';
import { PaneIcon } from './PaneIcon';

import type { ChatCourseKind } from '../../convex/lib/types';

interface ChatItemDeleteProps {
  chatId: string;
  title: string;
  subCourseCount: number;
  courseKind: ChatCourseKind | null;
}

export const ChatItemDelete = ({ chatId, title, subCourseCount, courseKind }: ChatItemDeleteProps) => {
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <button
        className="chat-item-tool chat-item-delete"
        type="button"
        aria-label={`Delete ${title}`}
        title="Delete chat"
        onClick={() => setIsAsking(true)}
      >
        <PaneIcon name="delete" />
      </button>
      {isAsking && (
        <ChatDeleteDialog
          chatId={chatId}
          title={title}
          subCourseCount={subCourseCount}
          courseKind={courseKind}
          onClose={() => setIsAsking(false)}
        />
      )}
    </>
  );
};
