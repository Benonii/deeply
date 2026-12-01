import { createContext, useCallback, useContext, useEffect } from 'react';

import { usePaneModuleParameter } from './paneHooks';
import { isCourseReady } from './paneParams';

import type { ChatListRow } from '../../convex/lib/types';
import type { PaneControl } from '../types';

const FIRST_MODULE_PARAMETER = '1';

const lastModuleByChat = new Map<string, string>();

export const PaneControlContext = createContext<PaneControl>({
  activeRow: undefined,
  openPane: () => {},
  openSection: () => {},
  isPaneOpen: false,
  isPaneSplit: false,
  closePane: () => {},
  isChatDocked: true,
  toggleChatDock: () => {},
  openDiagram: null
});

export function readLastPaneModule(chatId: string): string {
  return lastModuleByChat.get(chatId) ?? FIRST_MODULE_PARAMETER;
}

export function usePaneControl(): PaneControl {
  return useContext(PaneControlContext);
}

export function useCoursePane(routeChatId: string | undefined, activeRow: ChatListRow | undefined) {
  const {
    moduleParameter: shownModuleParameter,
    pushModuleParameter,
    replaceModuleParameter
  } = usePaneModuleParameter(routeChatId);
  const isReady = isCourseReady(activeRow);
  const showModule = useCallback(
    (moduleParameter: string | null, shouldReplace = false) =>
      (shouldReplace ? replaceModuleParameter : pushModuleParameter)(moduleParameter),
    [pushModuleParameter, replaceModuleParameter]
  );
  const openPane = useCallback(
    (moduleParameter?: string) =>
      showModule(moduleParameter ?? lastModuleByChat.get(routeChatId ?? '') ?? FIRST_MODULE_PARAMETER),
    [showModule, routeChatId]
  );
  useEffect(() => {
    if (!routeChatId || shownModuleParameter === null) return;
    lastModuleByChat.set(routeChatId, shownModuleParameter);
  }, [routeChatId, shownModuleParameter]);
  return {
    moduleParameter: isReady ? shownModuleParameter : null,
    openPane,
    closePane: () => showModule(null),
    selectModule: (moduleParameter: string) => showModule(moduleParameter)
  };
}
