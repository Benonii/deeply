import { useSyncExternalStore } from 'react';
import { COLOR_SCHEME_STORAGE_KEY, SYSTEM_DARK_QUERY } from './colorSchemeScript';

export type ColorScheme = 'light' | 'dark';

export type ColorSchemeChoice = ColorScheme | 'system';

const listeners = new Set<() => void>();

export function readColorScheme(): ColorScheme {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.dataset.scheme === 'dark' ? 'dark' : 'light';
}

export function readColorSchemeChoice(): ColorSchemeChoice {
  try {
    const storedChoice = localStorage.getItem(COLOR_SCHEME_STORAGE_KEY);
    return storedChoice === 'dark' || storedChoice === 'system' ? storedChoice : 'light';
  } catch {
    return 'light';
  }
}

function applyColorScheme(choice: ColorSchemeChoice) {
  const isDark = choice === 'system' ? window.matchMedia(SYSTEM_DARK_QUERY).matches : choice === 'dark';
  if (isDark) document.documentElement.dataset.scheme = 'dark';
  else delete document.documentElement.dataset.scheme;
}

export function saveColorSchemeChoice(choice: ColorSchemeChoice) {
  try {
    localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, choice);
  } catch {}
  applyColorScheme(choice);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  const systemQuery = window.matchMedia(SYSTEM_DARK_QUERY);
  const followSystem = () => {
    if (readColorSchemeChoice() !== 'system') return;
    applyColorScheme('system');
    listener();
  };
  listeners.add(listener);
  systemQuery.addEventListener('change', followSystem);
  return () => {
    listeners.delete(listener);
    systemQuery.removeEventListener('change', followSystem);
  };
}

export function useColorScheme(): ColorScheme {
  return useSyncExternalStore(subscribe, readColorScheme, () => 'light');
}

export function useColorSchemeChoice(): ColorSchemeChoice {
  return useSyncExternalStore(subscribe, readColorSchemeChoice, () => 'light');
}
