import { ThreadListPrimitive } from '@assistant-ui/react';

import { SideFoot, Wordmark } from '../platform/Shell';
import { ChatList } from './ChatList';
import { useAdoptCourseChats, useChatListReload, useChatRows } from './chatHooks';

interface ChatSidebarProps {
  isHidden: boolean;
  onNavigate: () => void;
}

export const ChatSidebar = ({ isHidden, onNavigate }: ChatSidebarProps) => {
  const { rows } = useChatRows();
  useChatListReload(rows);
  useAdoptCourseChats();
  return (
    <aside id="chat-side" className="chat-side" aria-label="Chats" inert={isHidden}>
      <Wordmark />
      <ThreadListPrimitive.Root className="chat-side-list">
        <ThreadListPrimitive.New className="chat-new" onClick={onNavigate}>
          <span aria-hidden>+</span> New chat
        </ThreadListPrimitive.New>
        <h2 className="nav-label chat-side-label">Chats</h2>
        <ChatList rows={rows} onNavigate={onNavigate} />
      </ThreadListPrimitive.Root>
      <SideFoot />
    </aside>
  );
};
