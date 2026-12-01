import { useEffect } from 'react';

import { readChatPath } from '../lib/routes';
import { readRestoreTarget, saveChatPaneModule, saveChatScroll } from './chatSpots';

import type { RefObject } from 'react';

const RESTORE_HOLD_MILLISECONDS = 600;

const RESTORE_LIMIT_MILLISECONDS = 2500;

function isRestoreDone(scrollingElement: HTMLElement, target: number, elapsed: number): boolean {
  if (elapsed > RESTORE_LIMIT_MILLISECONDS) return true;
  return elapsed > RESTORE_HOLD_MILLISECONDS && Math.abs(scrollingElement.scrollTop - target) < 2;
}

export function useChatSpotScroll(reference: RefObject<HTMLElement | null>, chatId: string | undefined, part: string) {
  useEffect(() => {
    const scrollingElement = reference.current;
    if (!scrollingElement || !chatId) return;
    const target = readRestoreTarget(chatId, part);
    const startedAt = performance.now();
    let isRestoring = target !== null;
    let frame = 0;
    const restore = () => {
      if (target === null) return;
      scrollingElement.scrollTop = target;
      isRestoring = !isRestoreDone(scrollingElement, target, performance.now() - startedAt);
      frame = isRestoring ? requestAnimationFrame(restore) : 0;
    };
    const save = () => {
      if (!isRestoring) saveChatScroll(chatId, part, scrollingElement.scrollTop);
    };
    restore();
    scrollingElement.addEventListener('scroll', save, { passive: true });
    return () => {
      scrollingElement.removeEventListener('scroll', save);
      cancelAnimationFrame(frame);
    };
  }, [reference, chatId, part]);
}

export function useSavePaneModule(chatId: string | undefined, isKnown: boolean, paneModule: string | null) {
  useEffect(() => {
    if (!chatId || !isKnown || window.location.pathname !== readChatPath(chatId)) return;
    saveChatPaneModule(chatId, paneModule);
  }, [chatId, isKnown, paneModule]);
}
