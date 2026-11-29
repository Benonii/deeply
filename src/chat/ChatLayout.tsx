import { useEffect, useMemo, useState } from 'react';

import { useMediaQuery } from '../lib/hooks';
import { ChatHeader } from './ChatHeader';
import { ChatHome } from './ChatHome';
import { ChatSidebar } from './ChatSidebar';
import { CoursePane } from './CoursePane';
import { useChatRows } from './chatHooks';
import { PHONE_MEDIA_QUERY, TABLET_MEDIA_QUERY } from './layout';
import { isCourseReady } from './paneParams';
import { PaneControlContext, useCoursePane } from './paneControl';
import { usePanePresence } from './paneHooks';

import type { ChatListRow } from '../../convex/lib/types';
import type { ShownPane } from '../types';

interface ChatLayoutProps {
  routeChatId: string | undefined;
}

function isSamePane(shownPane: ShownPane | null, row: ChatListRow, moduleParam: string): boolean {
  return shownPane?.row === row && shownPane.moduleParam === moduleParam;
}

function readPaneClass(isShown: boolean, isSheet: boolean): string {
  if (!isShown) return '';
  return isSheet ? 'has-pane-sheet' : 'has-pane-split';
}

export const ChatLayout = ({ routeChatId }: ChatLayoutProps) => {
  const isPhone = useMediaQuery(PHONE_MEDIA_QUERY);
  const isTablet = useMediaQuery(TABLET_MEDIA_QUERY);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { rowsByID } = useChatRows();
  const activeRow = routeChatId ? rowsByID.get(routeChatId) : undefined;
  const pane = useCoursePane(routeChatId, activeRow);
  const presence = usePanePresence(pane.moduleParam !== null);
  const [shownPane, setShownPane] = useState<ShownPane | null>(null);
  if (pane.moduleParam !== null && activeRow && !isSamePane(shownPane, activeRow, pane.moduleParam)) {
    setShownPane({ row: activeRow, moduleParam: pane.moduleParam });
  }
  const isSheet = isPhone || isTablet;
  const isSplit = presence.isShown && !isSheet;
  const isSidebarShown = isSplit || (isPhone ? isDrawerOpen : !(isTablet && isCollapsed));
  const closeDrawer = () => setIsDrawerOpen(false);
  const toggleSidebar = () => (isPhone ? setIsDrawerOpen(!isDrawerOpen) : setIsCollapsed(!isCollapsed));
  const openChat = (chatId: string | undefined) => {
    closeDrawer();
    if (chatId && chatId === routeChatId && isCourseReady(activeRow)) pane.openPane();
  };
  const paneControl = useMemo(() => ({ activeRow, openPane: pane.openPane }), [activeRow, pane.openPane]);

  useEffect(() => {
    if (!isDrawerOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsDrawerOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [isDrawerOpen]);

  return (
    <PaneControlContext.Provider value={paneControl}>
      <div
        className={`chat-shell ${isSidebarShown ? 'is-sidebar-shown' : 'is-sidebar-hidden'} ${readPaneClass(presence.isShown, isSheet)}`}
      >
        <ChatSidebar isHidden={!isSidebarShown} isRail={isSplit} onOpenChat={openChat} />
        {isPhone && isDrawerOpen && (
          <button className="chat-scrim" type="button" aria-label="Close the chat list" onClick={closeDrawer} />
        )}
        {presence.isShown && shownPane && (
          <CoursePane
            row={shownPane.row}
            moduleParam={shownPane.moduleParam}
            isSheet={isSheet}
            isClosing={presence.isClosing}
            onSelectModule={pane.selectModule}
            onClose={pane.closePane}
          />
        )}
        <div className="chat-main" inert={presence.isShown && isSheet}>
          <ChatHeader isSidebarShown={isSidebarShown} onToggleSidebar={toggleSidebar} />
          <div className="chat-body">
            <ChatHome />
          </div>
        </div>
      </div>
    </PaneControlContext.Provider>
  );
};
