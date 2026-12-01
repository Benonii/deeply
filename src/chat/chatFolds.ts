import { useSyncExternalStore } from 'react';

const FOLDED_CHATS_KEY = 'deeply-folded-chats';

const NO_FOLDED_CHATS: ReadonlySet<string> = new Set();

const listeners = new Set<() => void>();

let foldedChatIds: ReadonlySet<string> | null = null;

function loadFoldedChatIds(): ReadonlySet<string> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(FOLDED_CHATS_KEY) ?? '[]');
    return new Set(Array.isArray(stored) ? stored.filter((chatId) => typeof chatId === 'string') : []);
  } catch (caughtError) {
    console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
    return NO_FOLDED_CHATS;
  }
}

function readFoldedChatIds(): ReadonlySet<string> {
  foldedChatIds ??= loadFoldedChatIds();
  return foldedChatIds;
}

function saveFoldedChatIds(next: ReadonlySet<string>) {
  foldedChatIds = next;
  try {
    localStorage.setItem(FOLDED_CHATS_KEY, JSON.stringify([...next]));
  } catch (caughtError) {
    console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setChatFolded(chatId: string, isFolded: boolean) {
  const current = readFoldedChatIds();
  if (current.has(chatId) === isFolded) return;
  const next = new Set(current);
  if (isFolded) next.add(chatId);
  else next.delete(chatId);
  saveFoldedChatIds(next);
}

export function useFoldedChatIds(): ReadonlySet<string> {
  return useSyncExternalStore(subscribe, readFoldedChatIds, () => NO_FOLDED_CHATS);
}
