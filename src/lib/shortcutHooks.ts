import { useEffect, useRef, useSyncExternalStore } from 'react';

import { listShortcutKeys, matchShortcut } from './shortcuts';

import type { ShortcutHandlers, ShortcutID } from '../types';

const APPLE_PLATFORM_PATTERN = /Mac|iPhone|iPad/;

const BLOCKING_LAYER_SELECTOR = 'dialog[open], .acc-dialog, .cd.open';

const subscribeToNothing = () => () => {};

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
    const runShortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const shortcutID = matchShortcut(event, isAppleComputer());
      const handler = shortcutID && handlersReference.current[shortcutID];
      if (!handler) return;
      event.preventDefault();
      if (event.repeat || document.querySelector(BLOCKING_LAYER_SELECTOR)) return;
      handler();
    };
    window.addEventListener('keydown', runShortcut);
    return () => window.removeEventListener('keydown', runShortcut);
  }, []);
}
