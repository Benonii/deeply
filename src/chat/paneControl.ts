import { createContext, useCallback, useContext, useEffect } from 'react';

import { useChatIsEmpty, usePaneModuleParam } from './paneHooks';
import { isCourseReady } from './paneParams';

import type { ChatListRow } from '../../convex/lib/types';
import type { PaneControl } from '../types';

const FIRST_MODULE_PARAM = '1';

const lastModuleByChat = new Map<string, string>();

const checkedChats = new Set<string>();

export const PaneControlContext = createContext<PaneControl>({
  activeRow: undefined,
  openPane: () => {},
  openSection: () => {}
});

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
  const { moduleParam, isSettled, pushModuleParam, replaceModuleParam } = usePaneModuleParam(routeChatId);
  const isReady = isCourseReady(activeRow);
  const showModule = useCallback(
    (param: string | null, shouldReplace = false) => (shouldReplace ? replaceModuleParam : pushModuleParam)(param),
    [pushModuleParam, replaceModuleParam]
  );
  const openPane = useCallback(
    (param?: string) => showModule(param ?? lastModuleByChat.get(routeChatId ?? '') ?? FIRST_MODULE_PARAM),
    [showModule, routeChatId]
  );
  const autoOpenPane = useCallback(() => showModule(FIRST_MODULE_PARAM, true), [showModule]);
  useEffect(() => {
    if (!routeChatId || moduleParam === null) return;
    lastModuleByChat.set(routeChatId, moduleParam);
    checkedChats.add(routeChatId);
  }, [routeChatId, moduleParam]);
  const shouldCheck = Boolean(
    routeChatId && isSettled && isReady && moduleParam === null && !checkedChats.has(routeChatId)
  );
  useAutoOpen(routeChatId, shouldCheck, autoOpenPane);
  return {
    moduleParam: isReady ? moduleParam : null,
    openPane,
    closePane: () => showModule(null),
    selectModule: (param: string) => showModule(param)
  };
}
