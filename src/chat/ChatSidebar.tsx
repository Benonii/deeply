import { Library, SquarePen } from 'lucide-react';
import { ThreadListPrimitive } from '@assistant-ui/react';

import { SideFoot, Wordmark } from '../platform/Shell';
import { ChatList } from './ChatList';
import { useAdoptCourseChats, useChatListReload, useChatRows, useUnfoldOpenSubCourse } from './chatHooks';

interface ChatSidebarProps {
  isHidden: boolean;
  isRail: boolean;
  onOpenChat: (chatId: string | undefined) => void;
}

export const ChatSidebar = ({ isHidden, isRail, onOpenChat }: ChatSidebarProps) => {
  const { rows } = useChatRows();
  useChatListReload(rows);
  useAdoptCourseChats();
  useUnfoldOpenSubCourse();
  return (
    <aside id="chat-side" className={`chat-side ${isRail ? 'is-rail' : ''}`} aria-label="Chats" inert={isHidden}>
      <Wordmark />
      <ThreadListPrimitive.Root className="chat-side-list">
        <ThreadListPrimitive.New className="chat-new" title="New chat" onClick={() => onOpenChat(undefined)}>
          <SquarePen size={18} aria-hidden /> <span className="chat-new-label">New chat</span>
        </ThreadListPrimitive.New>
        <h2 className="chat-side-heading">
          <Library size={18} aria-hidden />
          <span>Courses</span>
        </h2>
        <ChatList rows={rows} onOpenChat={onOpenChat} />
      </ThreadListPrimitive.Root>
      <SideFoot />
    </aside>
  );
};
