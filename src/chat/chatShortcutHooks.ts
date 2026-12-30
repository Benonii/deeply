import { flushSync } from 'react-dom';
import { useAui } from '@assistant-ui/react';

import { useShortcuts } from '../lib/shortcutHooks';
import { focusChatComposer, focusCoursePane } from './paneDom';
import { isCourseReady } from './paneParams';

import type { PaneControl } from '../types';

interface ChatShortcutActions {
  paneControl: PaneControl;
  hasComposer: boolean;
  isDiagramOpen: boolean;
  onOpenNewChat: () => void;
  onToggleSidebar: () => void;
  onCloseDiagram: () => void;
}

export function useChatShortcuts({
  paneControl,
  hasComposer,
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
    else openPane();
  };
  const hasCourse = isDiagramOpen || isPaneOpen || isCourseReady(activeRow);
  useShortcuts({
    'new-chat': openNewChat,
    'toggle-sidebar': onToggleSidebar,
    'toggle-chat': hasComposer ? toggleChat : undefined,
    'toggle-course': hasCourse ? toggleCourse : undefined
  });
}
