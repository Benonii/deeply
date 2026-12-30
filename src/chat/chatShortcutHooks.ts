import { flushSync } from 'react-dom';
import { useAui } from '@assistant-ui/react';

import { openCourseSearch } from '../courses/courseSearchFocus';
import { useShortcuts } from '../lib/shortcutHooks';
import { focusChatComposer, focusCoursePane } from './paneDom';
import { isCourseReady } from './paneParams';

import type { PaneControl } from '../types';

interface ChatShortcutActions {
  paneControl: PaneControl;
  isDiagramOpen: boolean;
  onOpenNewChat: () => void;
  onToggleSidebar: () => void;
  onCloseDiagram: () => void;
}

export function useChatShortcuts({
  paneControl,
  isDiagramOpen,
  onOpenNewChat,
  onToggleSidebar,
  onCloseDiagram
}: ChatShortcutActions) {
  const aui = useAui();
  const { activeRow, isPaneOpen, isChatDocked, openPane, closePane, toggleChatDock } = paneControl;
  const openNewChat = () => {
    onOpenNewChat();
    aui.threads.switchToNewThread();
    requestAnimationFrame(focusChatComposer);
  };
  const toggleChat = () => {
    if (isPaneOpen && !isDiagramOpen) flushSync(toggleChatDock);
    if (isPaneOpen && !isDiagramOpen && isChatDocked) focusCoursePane();
    else focusChatComposer();
  };
  const toggleCourse = () => {
    if (isDiagramOpen) onCloseDiagram();
    else if (isPaneOpen) closePane();
    else if (isCourseReady(activeRow)) openPane();
  };
  useShortcuts({
    'new-chat': openNewChat,
    'find-course': openCourseSearch,
    'toggle-sidebar': onToggleSidebar,
    'toggle-chat': toggleChat,
    'toggle-course': toggleCourse
  });
}
