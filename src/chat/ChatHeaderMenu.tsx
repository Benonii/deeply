import { Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { useId, useRef, useState } from 'react';

import { ChatDeleteDialog } from './ChatDeleteDialog';
import { ChatRenameDialog } from './ChatRenameDialog';
import { usePopover } from '../lib/usePopover';

import type { ChatCourseKind } from '../../convex/lib/types';
import type { ChatHeaderDialog } from '../types';

interface ChatHeaderMenuProps {
  chatId: string;
  title: string;
  subCourseCount: number;
  courseKind: ChatCourseKind | null;
}

export const ChatHeaderMenu = ({ chatId, title, subCourseCount, courseKind }: ChatHeaderMenuProps) => {
  const { isOpen, setIsOpen, rootReference } = usePopover<HTMLDivElement>();
  const [shownDialog, setShownDialog] = useState<ChatHeaderDialog | null>(null);
  const menuButtonReference = useRef<HTMLButtonElement>(null);
  const menuID = useId();
  const showDialog = (dialog: ChatHeaderDialog) => {
    setIsOpen(false);
    setShownDialog(dialog);
  };
  const closeDialog = () => {
    setShownDialog(null);
    menuButtonReference.current?.focus();
  };
  return (
    <div className="cpane-menu chat-head-more" ref={rootReference}>
      <button
        ref={menuButtonReference}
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
            className="cpane-menu-item chat-head-menu-item"
            type="button"
            role="menuitem"
            onClick={() => showDialog('rename')}
          >
            <Pencil size={15} strokeWidth={1.75} aria-hidden />
            <span>Rename chat</span>
          </button>
          <button
            className="cpane-menu-item chat-head-menu-item is-danger"
            type="button"
            role="menuitem"
            onClick={() => showDialog('delete')}
          >
            <Trash2 size={15} strokeWidth={1.75} aria-hidden />
            <span>Delete chat</span>
          </button>
        </div>
      )}
      {shownDialog === 'rename' && <ChatRenameDialog chatId={chatId} title={title} onClose={closeDialog} />}
      {shownDialog === 'delete' && (
        <ChatDeleteDialog
          chatId={chatId}
          title={title}
          subCourseCount={subCourseCount}
          courseKind={courseKind}
          onClose={closeDialog}
        />
      )}
    </div>
  );
};
