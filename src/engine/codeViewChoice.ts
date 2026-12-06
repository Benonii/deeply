import { useSyncExternalStore } from 'react';

const CODE_VIEW_KEY_PREFIX = 'deeply-code-view:';

const listeners = new Set<() => void>();

const rememberedViews = new Map<string, string | null>();

const readStorageKey = (course: string): string => `${CODE_VIEW_KEY_PREFIX}${course}`;

function loadRememberedView(course: string): string | null {
  try {
    return localStorage.getItem(readStorageKey(course));
  } catch (caughtError) {
    console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
    return null;
  }
}

function readRememberedView(course: string): string | null {
  if (!rememberedViews.has(course)) rememberedViews.set(course, loadRememberedView(course));
  return rememberedViews.get(course) ?? null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function rememberCodeView(course: string, view: string) {
  if (readRememberedView(course) === view) return;
  rememberedViews.set(course, view);
  try {
    localStorage.setItem(readStorageKey(course), view);
  } catch (caughtError) {
    console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
  }
  for (const listener of listeners) listener();
}

export function useRememberedCodeView(course: string): string | null {
  return useSyncExternalStore(
    subscribe,
    () => readRememberedView(course),
    () => null
  );
}
