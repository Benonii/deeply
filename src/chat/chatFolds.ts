import { useSyncExternalStore } from 'react';

const EXPANDED_CHATS_KEY = 'deeply-expanded-chats';

const NO_EXPANDED_CHATS: ReadonlySet<string> = new Set();

const listeners = new Set<() => void>();

let expandedChatIds: ReadonlySet<string> | null = null;

function loadExpandedChatIds(): ReadonlySet<string> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(EXPANDED_CHATS_KEY) ?? '[]');
    return new Set(Array.isArray(stored) ? stored.filter((chatId) => typeof chatId === 'string') : []);
  } catch (caughtError) {
    console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
    return NO_EXPANDED_CHATS;
  }
}

function readExpandedChatIds(): ReadonlySet<string> {
  expandedChatIds ??= loadExpandedChatIds();
  return expandedChatIds;
}

function saveExpandedChatIds(next: ReadonlySet<string>) {
  expandedChatIds = next;
  try {
    localStorage.setItem(EXPANDED_CHATS_KEY, JSON.stringify([...next]));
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

export function setChatExpanded(chatId: string, isExpanded: boolean) {
  const current = readExpandedChatIds();
  if (current.has(chatId) === isExpanded) return;
  const next = new Set(current);
  if (isExpanded) next.add(chatId);
  else next.delete(chatId);
  saveExpandedChatIds(next);
}

export function useExpandedChatIds(): ReadonlySet<string> {
  return useSyncExternalStore(subscribe, readExpandedChatIds, () => NO_EXPANDED_CHATS);
}
