import { PanelLeftOpen, X } from 'lucide-react';
import { NEW_CHAT_TITLE } from '../../convex/lib/chats';
import { useShortcutLabel } from '../lib/shortcutHooks';
import { ChatBackToParent } from './ChatBackToParent';
import { ChatHeaderCourseActions } from './ChatHeaderCourseActions';
import { ChatHeaderMenu } from './ChatHeaderMenu';
import { useActiveChatId, useChatRows } from './chatHooks';
import { usePaneControl } from './paneControl';
import { readListedParent } from './chatTree';

interface ChatHeaderProps {
  isSidebarShown: boolean;
  onToggleSidebar: () => void;
  pageTitle?: string;
}

export const ChatHeader = ({ isSidebarShown, onToggleSidebar, pageTitle }: ChatHeaderProps) => {
  const chatId = useActiveChatId();
  const { rowsByID, subCoursesByParent } = useChatRows();
  const row = chatId ? rowsByID.get(chatId) : undefined;
  const parentRow = readListedParent(row, rowsByID);
  const title = pageTitle ?? row?.title ?? NEW_CHAT_TITLE;
  const courseKeys = useShortcutLabel('toggle-course');
  const { isPaneSplit, closePane } = usePaneControl();
  return (
    <header className="chat-head">
      <button
        className="chat-menu"
        type="button"
        aria-controls="chat-side"
        aria-expanded={isSidebarShown}
        aria-label={isSidebarShown ? 'Hide chats' : 'Show chats'}
        data-tooltip={isSidebarShown ? 'Hide chats' : 'Show chats'}
        onClick={onToggleSidebar}
      >
        <PanelLeftOpen size={18} strokeWidth={1.75} aria-hidden />
      </button>
      {parentRow && <ChatBackToParent parentRow={parentRow} />}
      <p className="chat-head-title">{title}</p>
      {chatId && row && <ChatHeaderCourseActions row={row} />}
      {chatId && row && !pageTitle && (
        <ChatHeaderMenu
          key={chatId}
          chatId={chatId}
          title={title}
          subCourseCount={subCoursesByParent.get(chatId)?.length ?? 0}
          courseKind={row.course?.kind ?? null}
        />
      )}
      {isPaneSplit && (
        <button
          className="chat-head-close"
          type="button"
          aria-label="Close the course"
          data-tooltip="Close course"
          data-shortcut={courseKeys}
          data-shortcut-id="toggle-course"
          onClick={closePane}
        >
          <X size={16} strokeWidth={1.75} aria-hidden />
        </button>
      )}
    </header>
  );
};
