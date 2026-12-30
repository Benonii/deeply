import { useEffect, useMemo, useRef, useState } from 'react';
import { useConvexAuth } from 'convex/react';
import { navigateTo } from '@farm.js/core/client';

import { useMediaQuery } from '../lib/hooks';
import { runShortcut } from '../lib/shortcutHooks';
import { ChatDockResizer } from './ChatDockResizer';
import { ChatHeader } from './ChatHeader';
import { ChatHome } from './ChatHome';
import { ChatPalette } from './ChatPalette';
import { ChatSidebar } from './ChatSidebar';
import { CoursePane } from './CoursePane';
import { DiagramPane } from './DiagramPane';
import { useChatRows } from './chatHooks';
import { useChatShortcuts } from './chatShortcutHooks';
import { useDockWidth } from './dockWidthHooks';
import { useKeyboardViewport } from './keyboardHooks';
import { useSavePaneModule } from './chatSpotHooks';
import { PHONE_MEDIA_QUERY, TABLET_MEDIA_QUERY } from './layout';
import { formatPaneModuleParameter } from './paneParams';
import { PaneControlContext, useCoursePane } from './paneControl';
import { usePanePresence, useSheetDrag } from './paneHooks';

import type { CSSProperties, TransitionEvent } from 'react';
import type { DrawableDiagram, ChatListRow } from '../../convex/lib/types';
import type { ChatPage, PaneSectionRequest, PaneSectionTarget, ShownPane } from '../types';

interface ChatLayoutProps {
  routeChatId: string | undefined;
  page?: ChatPage;
}

function isSamePane(shownPane: ShownPane | null, row: ChatListRow | undefined, moduleParameter: string): boolean {
  return shownPane !== null && shownPane.row === row && shownPane.moduleParameter === moduleParameter;
}

function readPaneClass(isShown: boolean, isSheet: boolean): string {
  if (!isShown) return '';
  return isSheet ? 'has-pane-sheet' : 'has-pane-split';
}

export const ChatLayout = ({ routeChatId, page }: ChatLayoutProps) => {
  useKeyboardViewport();
  const isPhone = useMediaQuery(PHONE_MEDIA_QUERY);
  const isTablet = useMediaQuery(TABLET_MEDIA_QUERY);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { rows, rowsByID } = useChatRows();
  const { isLoading: isAuthLoading, isAuthenticated } = useConvexAuth();
  const activeRow = routeChatId ? rowsByID.get(routeChatId) : undefined;
  const isRowLoading = isAuthLoading || (isAuthenticated && rows === undefined);
  const pane = useCoursePane(routeChatId, activeRow, isRowLoading);
  const [openedDiagram, setOpenedDiagram] = useState<DrawableDiagram | null>(null);
  const [diagramChatId, setDiagramChatId] = useState(routeChatId);
  if (diagramChatId !== routeChatId) {
    setDiagramChatId(routeChatId);
    setOpenedDiagram(null);
  }
  const [shownDiagram, setShownDiagram] = useState<DrawableDiagram | null>(null);
  if (openedDiagram && openedDiagram !== shownDiagram) setShownDiagram(openedDiagram);
  const openKind = openedDiagram ? 'diagram' : pane.moduleParameter !== null ? 'course' : null;
  const [lastOpenKind, setLastOpenKind] = useState(openKind);
  if (openKind && openKind !== lastOpenKind) setLastOpenKind(openKind);
  const shownKind = openKind ?? lastOpenKind;
  const presence = usePanePresence(pane.moduleParameter !== null || openedDiagram !== null);
  useSavePaneModule(routeChatId, activeRow !== undefined, pane.moduleParameter);
  const [shownPane, setShownPane] = useState<ShownPane | null>(null);
  if (pane.moduleParameter !== null && !isSamePane(shownPane, activeRow, pane.moduleParameter)) {
    setShownPane({ row: activeRow, moduleParameter: pane.moduleParameter });
  }
  const isSheet = isPhone || isTablet;
  const isSplit = presence.isShown && !isSheet;
  const isSidebarShown = isPhone ? isDrawerOpen : !isCollapsed;
  const isRail = !isPhone && isCollapsed;
  const shellReference = useRef<HTMLDivElement>(null);
  const { dockWidth, resizerHandlers } = useDockWidth(shellReference);
  const closeDrawer = () => setIsDrawerOpen(false);
  const [isSidebarMoving, setIsSidebarMoving] = useState(false);
  const toggleSidebar = () => {
    if (isPhone) {
      setIsDrawerOpen(!isDrawerOpen);
      return;
    }
    setIsSidebarMoving(true);
    setIsCollapsed(!isCollapsed);
  };
  const finishSidebarMove = (event: TransitionEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget && event.propertyName === 'grid-template-columns') {
      setIsSidebarMoving(false);
    }
  };
  const openChat = (chatId: string | undefined) => {
    closeDrawer();
    if (page && chatId === undefined) navigateTo('/');
  };
  const [sectionTarget, setSectionTarget] = useState<PaneSectionTarget | null>(null);
  const [isChatDocked, setIsChatDocked] = useState(true);
  const [isChatOverlayOpen, setIsChatOverlayOpen] = useState(false);
  if (!presence.isShown && isChatOverlayOpen) setIsChatOverlayOpen(false);
  const isChatOver = presence.isShown && isSheet && isChatOverlayOpen;
  const isChatSheet = isChatOver && isPhone;
  const chatSheetDragHandlers = useSheetDrag(() => setIsChatOverlayOpen(false), isChatSheet);
  const openPane = pane.openPane;
  const isPaneOpen = pane.moduleParameter !== null || presence.isShown;
  const closePane = pane.closePane;
  const paneControl = useMemo(
    () => ({
      activeRow,
      openPane,
      openSection: ({ moduleNumber, moduleId, sectionId, blockIndex = null, isInQuiz = false }: PaneSectionRequest) => {
        openPane(formatPaneModuleParameter(moduleNumber - 1));
        setSectionTarget({ moduleId, sectionId, blockIndex, isInQuiz, requestedAt: Date.now() });
      },
      isPaneOpen,
      isPaneSplit: isSplit,
      closePane,
      isChatDocked: isSheet ? isChatOverlayOpen : isChatDocked,
      toggleChatDock: () =>
        isSheet ? setIsChatOverlayOpen((wasOpen) => !wasOpen) : setIsChatDocked((wasDocked) => !wasDocked),
      showChatDock: () => setIsChatDocked(true),
      openDiagram: (diagram: DrawableDiagram) => {
        setIsChatDocked(true);
        setIsChatOverlayOpen(false);
        setOpenedDiagram(diagram);
      }
    }),
    [activeRow, openPane, closePane, isSplit, isPaneOpen, isChatDocked, isChatOverlayOpen, isSheet]
  );

  useChatShortcuts({
    paneControl,
    hasComposer: !page,
    isDiagramOpen: openedDiagram !== null,
    onOpenNewChat: () => openChat(undefined),
    onToggleSidebar: toggleSidebar,
    onCloseDiagram: () => setOpenedDiagram(null)
  });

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
        ref={shellReference}
        style={dockWidth === null ? undefined : ({ '--chat-dock-chosen-width': `${dockWidth}px` } as CSSProperties)}
        className={`chat-shell ${isSidebarShown ? 'is-sidebar-shown' : 'is-sidebar-hidden'} ${isRail ? 'is-sidebar-rail' : ''} ${readPaneClass(presence.isShown, isSheet)} ${isSplit && !isChatDocked ? 'is-dock-hidden' : ''} ${isChatOver ? 'is-chat-over' : ''} ${isSidebarMoving ? 'is-sidebar-moving' : ''}`}
        onTransitionEnd={finishSidebarMove}
      >
        <ChatSidebar
          isHidden={!isSidebarShown && !isRail}
          isRail={isRail}
          onOpenChat={openChat}
          onOpenSearch={() => {
            closeDrawer();
            runShortcut('open-palette');
          }}
          onCollapse={toggleSidebar}
        />
        {isPhone && isDrawerOpen && (
          <button className="chat-scrim" type="button" aria-label="Close the chat list" onClick={closeDrawer} />
        )}
        {presence.isShown && shownKind === 'diagram' && shownDiagram && (
          <DiagramPane
            diagram={shownDiagram}
            isSheet={isSheet}
            isClosing={presence.isClosing}
            onClose={() => setOpenedDiagram(null)}
          />
        )}
        {presence.isShown && shownKind === 'course' && shownPane && (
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
        {isChatOver && (
          <button
            className="chat-over-scrim"
            type="button"
            aria-label="Hide the chat"
            onClick={() => setIsChatOverlayOpen(false)}
          />
        )}
        <div
          className="chat-main"
          {...(isChatSheet ? chatSheetDragHandlers : {})}
          inert={(presence.isShown && isSheet && !isChatOver) || (isSplit && !isChatDocked)}
        >
          {isSplit && isChatDocked && <ChatDockResizer dockWidth={dockWidth} handlers={resizerHandlers} />}
          {isChatSheet && (
            <div className="cpane-grab">
              <span className="cpane-grab-bar" aria-hidden />
            </div>
          )}
          <ChatHeader isSidebarShown={isSidebarShown} onToggleSidebar={toggleSidebar} pageTitle={page?.title} />
          <div className="chat-body">
            {page ? <div className="chat-page">{page.content}</div> : <ChatHome isHome={routeChatId === undefined} />}
          </div>
        </div>
        <ChatPalette routeChatId={routeChatId} page={page} />
      </div>
    </PaneControlContext.Provider>
  );
};
