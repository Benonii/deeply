import { useEffect, useMemo, useState } from 'react';

import { useMediaQuery } from '../lib/hooks';
import { ChatHeader } from './ChatHeader';
import { ChatHome } from './ChatHome';
import { ChatSidebar } from './ChatSidebar';
import { CoursePane } from './CoursePane';
import { useChatRows } from './chatHooks';
import { useSavePaneModule } from './chatSpotHooks';
import { PHONE_MEDIA_QUERY, TABLET_MEDIA_QUERY } from './layout';
import { formatPaneModuleParameter, isCourseReady } from './paneParams';
import { PaneControlContext, useCoursePane } from './paneControl';
import { usePanePresence } from './paneHooks';

import type { ChatListRow } from '../../convex/lib/types';
import type { PaneSectionRequest, PaneSectionTarget, ShownPane } from '../types';

interface ChatLayoutProps {
  routeChatId: string | undefined;
}

function isSamePane(shownPane: ShownPane | null, row: ChatListRow, moduleParameter: string): boolean {
  return shownPane?.row === row && shownPane.moduleParameter === moduleParameter;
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
  const presence = usePanePresence(pane.moduleParameter !== null);
  useSavePaneModule(routeChatId, activeRow !== undefined, pane.moduleParameter);
  const [shownPane, setShownPane] = useState<ShownPane | null>(null);
  if (pane.moduleParameter !== null && activeRow && !isSamePane(shownPane, activeRow, pane.moduleParameter)) {
    setShownPane({ row: activeRow, moduleParameter: pane.moduleParameter });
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
  const [sectionTarget, setSectionTarget] = useState<PaneSectionTarget | null>(null);
  const [isChatDocked, setIsChatDocked] = useState(true);
  const openPane = pane.openPane;
  const paneControl = useMemo(
    () => ({
      activeRow,
      openPane,
      openSection: ({ moduleNumber, moduleId, sectionId, blockIndex = null }: PaneSectionRequest) => {
        openPane(formatPaneModuleParameter(moduleNumber - 1));
        setSectionTarget({ moduleId, sectionId, blockIndex, requestedAt: Date.now() });
      },
      isChatDocked,
      toggleChatDock: () => setIsChatDocked((wasDocked) => !wasDocked)
    }),
    [activeRow, openPane, isChatDocked]
  );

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
        className={`chat-shell ${isSidebarShown ? 'is-sidebar-shown' : 'is-sidebar-hidden'} ${readPaneClass(presence.isShown, isSheet)} ${isSplit && !isChatDocked ? 'is-dock-hidden' : ''}`}
      >
        <ChatSidebar isHidden={!isSidebarShown} isRail={isSplit} onOpenChat={openChat} />
        {isPhone && isDrawerOpen && (
          <button className="chat-scrim" type="button" aria-label="Close the chat list" onClick={closeDrawer} />
        )}
        {presence.isShown && shownPane && (
          <CoursePane
            row={shownPane.row}
            moduleParameter={shownPane.moduleParameter}
            isSheet={isSheet}
            isClosing={presence.isClosing}
            sectionTarget={sectionTarget}
            onSectionShown={() => setSectionTarget(null)}
            onSelectModule={pane.selectModule}
            onClose={pane.closePane}
          />
        )}
        <div className="chat-main" inert={(presence.isShown && isSheet) || (isSplit && !isChatDocked)}>
          <ChatHeader isSidebarShown={isSidebarShown} onToggleSidebar={toggleSidebar} />
          <div className="chat-body">
            <ChatHome />
          </div>
        </div>
      </div>
    </PaneControlContext.Provider>
  );
};
