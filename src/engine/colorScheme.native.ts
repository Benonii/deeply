import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

import { COLOR_SCHEME_STORAGE_KEY } from './colorSchemeScript';

export type ColorScheme = 'light' | 'dark';

export type ColorSchemeChoice = ColorScheme | 'system';

const listeners = new Set<() => void>();

export function readColorSchemeChoice(): ColorSchemeChoice {
  const storedChoice = localStorage.getItem(COLOR_SCHEME_STORAGE_KEY);
  return storedChoice === 'dark' || storedChoice === 'system' ? storedChoice : 'light';
}

export function readColorScheme(): ColorScheme {
  const choice = readColorSchemeChoice();
  if (choice !== 'system') return choice;
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}

export function saveColorSchemeChoice(choice: ColorSchemeChoice) {
  localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, choice);
  Appearance.setColorScheme(choice === 'system' ? 'auto' : choice);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  const subscription = Appearance.addChangeListener(listener);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    subscription.remove();
  };
}

export function useColorScheme(): ColorScheme {
  return useSyncExternalStore(subscribe, readColorScheme);
}

export function useColorSchemeChoice(): ColorSchemeChoice {
  return useSyncExternalStore(subscribe, readColorSchemeChoice);
}
