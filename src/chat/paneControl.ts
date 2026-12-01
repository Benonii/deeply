import { createContext, useCallback, useContext, useEffect } from 'react';

import { useChatIsEmpty, usePaneModuleParameter } from './paneHooks';
import { isCourseReady } from './paneParams';

import type { ChatListRow } from '../../convex/lib/types';
import type { PaneControl } from '../types';

const FIRST_MODULE_PARAMETER = '1';

const lastModuleByChat = new Map<string, string>();

const checkedChats = new Set<string>();

export const PaneControlContext = createContext<PaneControl>({
  activeRow: undefined,
  openPane: () => {},
  openSection: () => {},
  isPaneOpen: false,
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

function useAutoOpen(routeChatId: string | undefined, shouldCheck: boolean, openPane: () => void) {
  const isEmpty = useChatIsEmpty(routeChatId, shouldCheck);
  useEffect(() => {
    if (!routeChatId || !shouldCheck || isEmpty === undefined) return;
    checkedChats.add(routeChatId);
    if (isEmpty) openPane();
  }, [routeChatId, shouldCheck, isEmpty, openPane]);
}

export function useCoursePane(routeChatId: string | undefined, activeRow: ChatListRow | undefined) {
  const {
    moduleParameter: shownModuleParameter,
    isSettled,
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
  const autoOpenPane = useCallback(() => showModule(FIRST_MODULE_PARAMETER, true), [showModule]);
  useEffect(() => {
    if (!routeChatId || shownModuleParameter === null) return;
    lastModuleByChat.set(routeChatId, shownModuleParameter);
    checkedChats.add(routeChatId);
  }, [routeChatId, shownModuleParameter]);
  const shouldCheck = Boolean(
    routeChatId && isSettled && isReady && shownModuleParameter === null && !checkedChats.has(routeChatId)
  );
  useAutoOpen(routeChatId, shouldCheck, autoOpenPane);
  return {
    moduleParameter: isReady ? shownModuleParameter : null,
    openPane,
    closePane: () => showModule(null),
    selectModule: (moduleParameter: string) => showModule(moduleParameter)
  };
}
