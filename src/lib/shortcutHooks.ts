import { useEffect, useRef, useSyncExternalStore } from 'react';

import { SHORTCUTS, listShortcutKeys, matchShortcut } from './shortcuts';
import { rememberShortcutUse } from './shortcutTips';

import type { RefObject } from 'react';
import type { Shortcut, ShortcutHandlers, ShortcutID } from '../types';

const APPLE_PLATFORM_PATTERN = /Mac|iPhone|iPad/;

const BLOCKING_LAYER_SELECTOR = 'dialog[open], .acc-dialog, .cd.open';

const subscribeToNothing = () => () => {};

const mountedHandlers = new Set<RefObject<ShortcutHandlers>>();

function findHandler(id: ShortcutID): (() => void) | undefined {
  for (const { current: handlers } of mountedHandlers) {
    if (handlers[id]) return handlers[id];
  }
  return undefined;
}

export function listAvailableShortcuts(): Shortcut[] {
  return SHORTCUTS.filter(({ id }) => findHandler(id) !== undefined);
}

export function runShortcut(id: ShortcutID) {
  findHandler(id)?.();
}

export function isAppleComputer(): boolean {
  return APPLE_PLATFORM_PATTERN.test(navigator.userAgent);
}

export function useIsAppleComputer(): boolean {
  return useSyncExternalStore(subscribeToNothing, isAppleComputer, () => false);
}

export function useShortcutLabel(id: ShortcutID): string {
  return listShortcutKeys(id, useIsAppleComputer()).join(' + ');
}

export function useShortcuts(handlers: ShortcutHandlers) {
  const handlersReference = useRef(handlers);
  handlersReference.current = handlers;
  useEffect(() => {
    mountedHandlers.add(handlersReference);
    const runPressedShortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const shortcutID = matchShortcut(event, isAppleComputer());
      if (!shortcutID || !(shortcutID in handlersReference.current)) return;
      event.preventDefault();
      if (event.repeat || document.querySelector(BLOCKING_LAYER_SELECTOR)) return;
      const handler = handlersReference.current[shortcutID];
      if (!handler) return;
      rememberShortcutUse(shortcutID);
      handler();
    };
    window.addEventListener('keydown', runPressedShortcut);
    return () => {
      mountedHandlers.delete(handlersReference);
      window.removeEventListener('keydown', runPressedShortcut);
    };
  }, []);
}
