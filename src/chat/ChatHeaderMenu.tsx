import { Ellipsis, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';

import { ChatDeleteDialog } from './ChatDeleteDialog';
import { usePopover } from '../lib/usePopover';

import type { ChatCourseKind } from '../../convex/lib/types';

interface ChatHeaderMenuProps {
  chatId: string;
  title: string;
  subCourseCount: number;
  courseKind: ChatCourseKind | null;
}

export const ChatHeaderMenu = ({ chatId, title, subCourseCount, courseKind }: ChatHeaderMenuProps) => {
  const { isOpen, setIsOpen, rootReference } = usePopover<HTMLDivElement>();
  const [isAskingToDelete, setIsAskingToDelete] = useState(false);
  const menuID = useId();
  return (
    <div className="cpane-menu chat-head-more" ref={rootReference}>
      <button
        className="chat-head-button"
        type="button"
        aria-label="More actions"
        data-tooltip="More"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuID}
        onClick={() => setIsOpen(!isOpen)}
      >
        <Ellipsis size={17} strokeWidth={1.75} aria-hidden />
      </button>
      {isOpen && (
        <div id={menuID} className="cpane-menu-list chat-head-menu" role="menu">
          <button
            className="cpane-menu-item chat-head-menu-item is-danger"
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              setIsAskingToDelete(true);
            }}
          >
            <Trash2 size={15} strokeWidth={1.75} aria-hidden />
            <span>Delete chat</span>
          </button>
        </div>
      )}
      {isAskingToDelete && (
        <ChatDeleteDialog
          chatId={chatId}
          title={title}
          subCourseCount={subCourseCount}
          courseKind={courseKind}
          onClose={() => setIsAskingToDelete(false)}
        />
      )}
    </div>
  );
};
