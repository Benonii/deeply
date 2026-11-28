import { useEffect, useMemo, useState } from 'react';
import { AssistantRuntimeProvider, AuiConfig, Suggestions } from '@assistant-ui/react';
import { navigateTo } from '@farm.js/core/client';

import { useMediaQuery } from '../lib/hooks';
import { readChatPath } from '../lib/routes';
import { ChatHeader } from './ChatHeader';
import { ChatHome } from './ChatHome';
import { ChatSidebar } from './ChatSidebar';
import { useChatListRuntime } from './chatRuntime';
import { CHAT_SUGGESTIONS, PHONE_MEDIA_QUERY, TABLET_MEDIA_QUERY } from './layout';

interface ChatWorkspaceProps {
  routeChatId: string | undefined;
}

export const ChatWorkspace = ({ routeChatId }: ChatWorkspaceProps) => {
  const isPhone = useMediaQuery(PHONE_MEDIA_QUERY);
  const isTablet = useMediaQuery(TABLET_MEDIA_QUERY);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const runtime = useChatListRuntime(routeChatId, (chatId) => {
    navigateTo(chatId ? readChatPath(chatId) : '/', { replace: routeChatId === undefined });
  });
  const config = useMemo(() => AuiConfig({ suggestions: Suggestions(CHAT_SUGGESTIONS) }), []);
  const isSidebarShown = isPhone ? isDrawerOpen : !(isTablet && isCollapsed);
  const closeDrawer = () => setIsDrawerOpen(false);
  const toggleSidebar = () => (isPhone ? setIsDrawerOpen(!isDrawerOpen) : setIsCollapsed(!isCollapsed));

  useEffect(() => {
    if (!isDrawerOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsDrawerOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [isDrawerOpen]);

  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      <div className={`chat-shell ${isSidebarShown ? 'is-sidebar-shown' : 'is-sidebar-hidden'}`}>
        <ChatSidebar isHidden={!isSidebarShown} onNavigate={closeDrawer} />
        {isPhone && isDrawerOpen && (
          <button className="chat-scrim" type="button" aria-label="Close the chat list" onClick={closeDrawer} />
        )}
        <div className="chat-main">
          <ChatHeader isSidebarShown={isSidebarShown} onToggleSidebar={toggleSidebar} />
          <div className="chat-body">
            <ChatHome />
          </div>
        </div>
      </div>
    </AssistantRuntimeProvider>
  );
};
