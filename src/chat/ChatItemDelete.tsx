import { useState } from 'react';

import { ChatDeleteDialog } from './ChatDeleteDialog';
import { PaneIcon } from './PaneIcon';

interface ChatItemDeleteProps {
  chatId: string;
  title: string;
  subCourseCount: number;
}

export const ChatItemDelete = ({ chatId, title, subCourseCount }: ChatItemDeleteProps) => {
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
          onClose={() => setIsAsking(false)}
        />
      )}
    </>
  );
};
