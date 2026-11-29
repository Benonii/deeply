import { useCallback, useEffect, useRef, useState } from 'react';
import { navigateTo } from '@farm.js/core/client';
import { asString, useQueryState } from '@farm.js/core/query/client';

import { useChatRows } from '../chat/chatHooks';
import { useLesson } from '../engine/lesson';
import { useProgress } from '../engine/progress';
import { CHAT_DRAWER_PARAMETER, INITIAL_SEEN_STATE, hasUnseenMessage } from './expandedParams';
import {
  isChatDrawerParameterOpen,
  isSameSeenState,
  readChatDrawerParameter,
  readNextSeenState
} from './expandedParams';
import { readBackToChatPath, readModuleProgress } from './expandedParams';

import type { ShellCourse } from '../platform/model';
import type { MouseEvent } from 'react';
import type { BackToChatLink, CourseChatState, ModuleProgress } from '../types';

export function useChatDrawerParameter() {
  const [drawerParameter, setValue] = useQueryState(CHAT_DRAWER_PARAMETER, asString);
  const isOpen = isChatDrawerParameterOpen(drawerParameter);
  const setIsOpen = useCallback((shouldOpen: boolean) => setValue(readChatDrawerParameter(shouldOpen)), [setValue]);
  return { isOpen, setIsOpen };
}

export function useChatDrawerSeen(chatId: string | null, isOpen: boolean) {
  const { rowsByID } = useChatRows();
  const updatedAt = chatId ? rowsByID.get(chatId)?.updatedAt : undefined;
  const [seen, setSeen] = useState(INITIAL_SEEN_STATE);
  const nextSeen = readNextSeenState(seen, updatedAt, isOpen);
  if (!isSameSeenState(seen, nextSeen)) setSeen(nextSeen);
  return { hasUnseen: hasUnseenMessage(nextSeen, updatedAt, isOpen), threadVersion: nextSeen.version };
}

function focusDrawer(drawer: HTMLElement | null) {
  const target = drawer?.querySelector<HTMLElement>('.chat-input') ?? drawer;
  target?.focus({ preventScroll: true });
}

export function useDrawerFocus(isOpen: boolean, fallbackSelector: string) {
  const drawerReference = useRef<HTMLElement>(null);
  const returnFocusReference = useRef<HTMLElement | null>(null);
  const wasOpenReference = useRef(isOpen);
  useEffect(() => {
    if (wasOpenReference.current === isOpen) return;
    wasOpenReference.current = isOpen;
    if (isOpen) {
      const active = document.activeElement;
      returnFocusReference.current = active instanceof HTMLElement && active !== document.body ? active : null;
      requestAnimationFrame(() => focusDrawer(drawerReference.current));
      return;
    }
    const returnTarget = returnFocusReference.current?.isConnected ? returnFocusReference.current : null;
    (returnTarget ?? document.querySelector<HTMLElement>(fallbackSelector))?.focus({ preventScroll: true });
  }, [isOpen, fallbackSelector]);
  return drawerReference;
}

export function useModuleProgress(course: ShellCourse): Map<string, ModuleProgress> {
  const { masteryByConcept } = useLesson();
  const { progress } = useProgress(course.id);
  return new Map(
    course.modules.map((courseModule) => {
      const conceptIDs = courseModule.pack?.conceptIds ?? [];
      const conceptResults = conceptIDs.map((conceptID) => masteryByConcept.get(conceptID)?.lastResult ?? null);
      return [courseModule.id, readModuleProgress(conceptResults, progress.done[courseModule.id] === true)];
    })
  );
}

export function useBackToChatLink(chat: CourseChatState, moduleIndex: number | null): BackToChatLink {
  const [isWaiting, setIsWaiting] = useState(false);
  const href = readBackToChatPath(chat.kind === 'found' ? chat.chatId : null, moduleIndex);
  const isLoading = chat.kind === 'loading';
  useEffect(() => {
    if (isWaiting && !isLoading) navigateTo(href);
  }, [isWaiting, isLoading, href]);
  const onClick = (event: MouseEvent) => {
    if (!isLoading) return;
    event.preventDefault();
    setIsWaiting(true);
  };
  return { href, isWaiting, onClick };
}
