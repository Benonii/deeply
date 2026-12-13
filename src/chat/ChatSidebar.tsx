import { Library, PanelLeftClose, PanelLeftOpen, Settings, SquarePen } from 'lucide-react';
import { openSettings } from '../settings/settingsStore';
import { ThreadListPrimitive } from '@assistant-ui/react';

import { AccountButton } from '../account';
import { Wordmark } from '../platform/Shell';
import { ChatList } from './ChatList';
import { useAdoptCourseChats, useChatListReload, useChatRows, useUnfoldOpenSubCourse } from './chatHooks';

interface ChatSidebarProps {
  isHidden: boolean;
  isRail: boolean;
  onOpenChat: (chatId: string | undefined) => void;
  onCollapse: () => void;
}

export const ChatSidebar = ({ isHidden, isRail, onOpenChat, onCollapse }: ChatSidebarProps) => {
  const { rows } = useChatRows();
  useChatListReload(rows);
  useAdoptCourseChats();
  useUnfoldOpenSubCourse();
  return (
    <aside id="chat-side" className={`chat-side ${isRail ? 'is-rail' : ''}`} aria-label="Chats" inert={isHidden}>
      <div className="chat-side-top">
        <Wordmark />
        <button
          className="chat-side-collapse"
          type="button"
          aria-label={isRail ? 'Expand the sidebar' : 'Contract the sidebar'}
          data-tooltip={isRail ? 'Expand' : 'Contract'}
          onClick={onCollapse}
        >
          {isRail ? (
            <PanelLeftOpen size={18} strokeWidth={1.75} aria-hidden />
          ) : (
            <PanelLeftClose size={18} strokeWidth={1.75} aria-hidden />
          )}
        </button>
      </div>
      <ThreadListPrimitive.Root className="chat-side-list">
        <ThreadListPrimitive.New className="chat-new" title="New chat" onClick={() => onOpenChat(undefined)}>
          <SquarePen size={18} aria-hidden /> <span className="chat-new-label">New chat</span>
        </ThreadListPrimitive.New>
        <h2 className="chat-side-heading">
          <Library size={18} aria-hidden />
          <span>Courses</span>
        </h2>
        <hr className="chat-side-divider" />
        <h2 className="chat-side-label">Chats</h2>
        <ChatList rows={rows} onOpenChat={onOpenChat} />
      </ThreadListPrimitive.Root>
      <div className="chat-side-foot">
        <button className="chat-new chat-side-settings" type="button" title="Settings" onClick={() => openSettings()}>
          <Settings size={18} aria-hidden /> <span className="chat-new-label">Settings</span>
        </button>
        <hr className="chat-side-divider" />
        <AccountButton hasMenu />
      </div>
    </aside>
  );
};
