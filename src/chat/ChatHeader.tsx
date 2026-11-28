import { NEW_CHAT_TITLE } from '../../convex/lib/chats';
import { useActiveChatId, useChatRows } from './chatHooks';

interface ChatHeaderProps {
  isSidebarShown: boolean;
  onToggleSidebar: () => void;
}

export const ChatHeader = ({ isSidebarShown, onToggleSidebar }: ChatHeaderProps) => {
  const chatId = useActiveChatId();
  const { rowsByID } = useChatRows();
  const title = (chatId ? rowsByID.get(chatId)?.title : undefined) ?? NEW_CHAT_TITLE;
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
        <span aria-hidden>☰</span>
      </button>
      <p className="chat-head-title">{title}</p>
    </header>
  );
};
