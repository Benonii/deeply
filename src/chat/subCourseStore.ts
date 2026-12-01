import { useSyncExternalStore } from 'react';

import type { SubCourseConfirmRequest, SubCourseDecision } from '../types';

const DECISION_KEY_PREFIX = 'deeply:sub-course-offer:';

let pendingConfirm: SubCourseConfirmRequest | null = null;

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setPendingConfirm(next: SubCourseConfirmRequest | null) {
  pendingConfirm = next;
  for (const listener of listeners) listener();
}

export function openSubCourseConfirm(request: SubCourseConfirmRequest) {
  setPendingConfirm(request);
}

export function closeSubCourseConfirm() {
  setPendingConfirm(null);
}

export function usePendingSubCourseConfirm(chatId: string | undefined): SubCourseConfirmRequest | null {
  const pending = useSyncExternalStore(subscribe, () => pendingConfirm);
  return pending && pending.chatId === chatId ? pending : null;
}

export function readSubCourseDecision(offerId: string): SubCourseDecision | null {
  try {
    const stored = window.localStorage.getItem(`${DECISION_KEY_PREFIX}${offerId}`);
    return stored ? (JSON.parse(stored) as SubCourseDecision) : null;
  } catch {
    return null;
  }
}

export function saveSubCourseDecision(offerId: string, decision: SubCourseDecision) {
  try {
    window.localStorage.setItem(`${DECISION_KEY_PREFIX}${offerId}`, JSON.stringify(decision));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
  }
}
