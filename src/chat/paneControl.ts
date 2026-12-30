import { createContext, useCallback, useContext, useEffect } from 'react';

import { usePaneModuleParameter } from './paneHooks';
import { canShowPane } from './paneParams';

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
  showChatDock: () => {},
  openDiagram: null
});

export function usePaneControl(): PaneControl {
  return useContext(PaneControlContext);
}

export function useCoursePane(
  routeChatId: string | undefined,
  activeRow: ChatListRow | undefined,
  isRowLoading: boolean
) {
  const {
    moduleParameter: shownModuleParameter,
    pushModuleParameter,
    replaceModuleParameter
  } = usePaneModuleParameter(routeChatId);
  const isShowable = canShowPane({ row: activeRow, isRowLoading });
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
    moduleParameter: isShowable ? shownModuleParameter : null,
    openPane,
    closePane: () => showModule(null),
    selectModule: (moduleParameter: string) => showModule(moduleParameter)
  };
}
