import { useState } from 'react';
import { Trash2 } from 'lucide-react';

import { ChatDeleteDialog } from './ChatDeleteDialog';

import type { ChatCourseKind } from '../../convex/lib/types';

interface ChatItemDeleteProps {
  chatId: string;
  title: string;
  subCourseCount: number;
  courseKind: ChatCourseKind | null;
  className: string;
}

export const ChatItemDelete = ({ chatId, title, subCourseCount, courseKind, className }: ChatItemDeleteProps) => {
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <button
        className={className}
        type="button"
        aria-label={`Delete ${title}`}
        data-tooltip="Delete chat"
        onClick={() => setIsAsking(true)}
      >
        <Trash2 size={16} strokeWidth={1.75} aria-hidden />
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
