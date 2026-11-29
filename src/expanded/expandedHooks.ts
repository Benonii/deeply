import { useCallback, useEffect, useRef, useState } from 'react';
import { navigateTo } from '@farm.js/core/client';
import { asString, useQueryState } from '@farm.js/core/query/client';

import { useChatRows } from '../chat/chatHooks';
import { useLesson } from '../engine/lesson';
import { useProgress } from '../engine/progress';
import { CHAT_DRAWER_PARAM, INITIAL_SEEN_STATE, hasUnseenMessage } from './expandedParams';
import { isChatDrawerParamOpen, isSameSeenState, readChatDrawerParam, readNextSeenState } from './expandedParams';
import { readBackToChatPath, readModuleProgress } from './expandedParams';

import type { ShellCourse } from '../platform/model';
import type { MouseEvent } from 'react';
import type { BackToChatLink, CourseChatState, ModuleProgress } from '../types';

export function useChatDrawerParam() {
  const [value, setValue] = useQueryState(CHAT_DRAWER_PARAM, asString);
  const isOpen = isChatDrawerParamOpen(value);
  const setIsOpen = useCallback((shouldOpen: boolean) => setValue(readChatDrawerParam(shouldOpen)), [setValue]);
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
  const drawerRef = useRef<HTMLElement>(null);
  const returnRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(isOpen);
  useEffect(() => {
    if (wasOpenRef.current === isOpen) return;
    wasOpenRef.current = isOpen;
    if (isOpen) {
      const active = document.activeElement;
      returnRef.current = active instanceof HTMLElement && active !== document.body ? active : null;
      requestAnimationFrame(() => focusDrawer(drawerRef.current));
      return;
    }
    const returnTarget = returnRef.current?.isConnected ? returnRef.current : null;
    (returnTarget ?? document.querySelector<HTMLElement>(fallbackSelector))?.focus({ preventScroll: true });
  }, [isOpen, fallbackSelector]);
  return drawerRef;
}

export function useModuleProgress(course: ShellCourse): Map<string, ModuleProgress> {
  const { masteryByConcept } = useLesson();
  const { progress } = useProgress(course.id);
  return new Map(
    course.modules.map((courseModule) => {
      const conceptIDs = courseModule.pack?.conceptIds ?? [];
      const results = conceptIDs.map((conceptID) => masteryByConcept.get(conceptID)?.lastResult ?? null);
      return [courseModule.id, readModuleProgress(results, progress.done[courseModule.id] === true)];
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
