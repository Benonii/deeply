import { useSyncExternalStore } from 'react';
import { COLOR_SCHEME_STORAGE_KEY } from './colorSchemeScript';

export type ColorScheme = 'light' | 'dark';

const listeners = new Set<() => void>();

export function readColorScheme(): ColorScheme {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.dataset.scheme === 'dark' ? 'dark' : 'light';
}

export function saveColorScheme(scheme: ColorScheme) {
  try {
    localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, scheme);
  } catch {}
  if (scheme === 'dark') document.documentElement.dataset.scheme = 'dark';
  else delete document.documentElement.dataset.scheme;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useColorScheme(): ColorScheme {
  return useSyncExternalStore(subscribe, readColorScheme, () => 'light');
}
