import { useSyncExternalStore } from 'react';

const CODE_LANGUAGE_KEY = 'deeply-code-language';

const listeners = new Set<() => void>();

let chosenLanguage: string | null | undefined;

function loadChosenLanguage(): string | null {
  try {
    return localStorage.getItem(CODE_LANGUAGE_KEY);
  } catch (caughtError) {
    console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
    return null;
  }
}

function readChosenLanguage(): string | null {
  chosenLanguage ??= loadChosenLanguage();
  return chosenLanguage;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function chooseCodeLanguage(language: string) {
  if (readChosenLanguage() === language) return;
  chosenLanguage = language;
  try {
    localStorage.setItem(CODE_LANGUAGE_KEY, language);
  } catch (caughtError) {
    console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
  }
  for (const listener of listeners) listener();
}

export function useChosenCodeLanguage(): string | null {
  return useSyncExternalStore(subscribe, readChosenLanguage, () => null);
}
