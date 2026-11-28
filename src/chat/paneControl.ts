import { createContext, useCallback, useContext, useEffect } from 'react';
import { navigateTo } from '@farm.js/core/client';

import { useChatIsEmpty, usePaneModuleParam } from './paneHooks';
import { isCourseReady, readPanePath } from './paneParams';

import type { ChatListRow } from '../../convex/lib/types';
import type { PaneControl } from '../types';

const FIRST_MODULE_PARAM = '1';

const lastModuleByChat = new Map<string, string>();

const checkedChats = new Set<string>();

export const PaneControlContext = createContext<PaneControl>({ activeRow: undefined, openPane: () => {} });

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
  const moduleParam = usePaneModuleParam();
  const isReady = isCourseReady(activeRow);
  const showModule = useCallback(
    (param: string | null, shouldReplace = false) => {
      if (!routeChatId) return;
      navigateTo(readPanePath(routeChatId, param), { scroll: false, replace: shouldReplace });
    },
    [routeChatId]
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
  const shouldCheck = Boolean(routeChatId && isReady && moduleParam === null && !checkedChats.has(routeChatId));
  useAutoOpen(routeChatId, shouldCheck, autoOpenPane);
  return {
    moduleParam: isReady ? moduleParam : null,
    openPane,
    closePane: () => showModule(null),
    selectModule: (param: string) => showModule(param)
  };
}
