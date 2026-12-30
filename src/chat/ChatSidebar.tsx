import { Library, PanelLeftClose, PanelLeftOpen, Search, Settings, SquarePen } from 'lucide-react';
import { Link } from '@farm.js/core/client';
import { usePathname } from '@farm.js/core/navigation';
import { openSettings } from '../settings/settingsStore';
import { ThreadListPrimitive } from '@assistant-ui/react';

import { AccountButton } from '../account';
import { useShortcutLabel } from '../lib/shortcutHooks';
import { Wordmark } from '../platform/Shell';
import { ChatList } from './ChatList';
import { useAdoptCourseChats, useChatListReload, useChatRows, useUnfoldOpenSubCourse } from './chatHooks';

interface ChatSidebarProps {
  isHidden: boolean;
  isRail: boolean;
  onOpenChat: (chatId: string | undefined) => void;
  onOpenSearch: () => void;
  onCollapse: () => void;
}

export const ChatSidebar = ({ isHidden, isRail, onOpenChat, onOpenSearch, onCollapse }: ChatSidebarProps) => {
  const { rows } = useChatRows();
  const route = usePathname();
  const newChatKeys = useShortcutLabel('new-chat');
  const searchKeys = useShortcutLabel('open-palette');
  const sidebarKeys = useShortcutLabel('toggle-sidebar');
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
          data-shortcut={sidebarKeys}
          data-shortcut-id="toggle-sidebar"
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
        <ThreadListPrimitive.New
          data-shortcut-id="new-chat"
          className="chat-new"
          title={`New chat (${newChatKeys})`}
          onClick={() => onOpenChat(undefined)}
        >
          <SquarePen size={18} aria-hidden /> <span className="chat-new-label">New chat</span>
        </ThreadListPrimitive.New>
        <button
          className="chat-new chat-side-search"
          type="button"
          title={`Search (${searchKeys})`}
          data-shortcut-id="open-palette"
          onClick={onOpenSearch}
        >
          <Search size={18} aria-hidden /> <span className="chat-new-label">Search</span>
          <kbd className="chat-side-keys">{searchKeys}</kbd>
        </button>
        <Link
          className="chat-new chat-side-courses"
          href="/courses"
          title="Courses"
          aria-current={route === '/courses' ? 'page' : undefined}
        >
          <Library size={18} aria-hidden /> <span className="chat-new-label">Courses</span>
        </Link>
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
