import { Menu } from 'lucide-react';
import { NEW_CHAT_TITLE } from '../../convex/lib/chats';
import { ChatBackToParent } from './ChatBackToParent';
import { ChatHeaderCourseActions } from './ChatHeaderCourseActions';
import { useActiveChatId, useChatRows } from './chatHooks';
import { readListedParent } from './chatTree';

interface ChatHeaderProps {
  isSidebarShown: boolean;
  onToggleSidebar: () => void;
}

export const ChatHeader = ({ isSidebarShown, onToggleSidebar }: ChatHeaderProps) => {
  const chatId = useActiveChatId();
  const { rowsByID } = useChatRows();
  const row = chatId ? rowsByID.get(chatId) : undefined;
  const parentRow = readListedParent(row, rowsByID);
  const title = row?.title ?? NEW_CHAT_TITLE;
  return (
    <header className="chat-head">
      <button
        className="chat-menu"
        type="button"
        aria-controls="chat-side"
        aria-expanded={isSidebarShown}
        aria-label={isSidebarShown ? 'Hide chats' : 'Show chats'}
        onClick={onToggleSidebar}
      >
        <Menu size={18} aria-hidden />
      </button>
      {parentRow && <ChatBackToParent parentRow={parentRow} />}
      <p className="chat-head-title">{title}</p>
      {chatId && row && <ChatHeaderCourseActions chatId={chatId} row={row} />}
    </header>
  );
};
