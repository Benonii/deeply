import { readBrowserValue, saveBrowserValue } from './browserStorage';

import type { ShortcutID } from '../types';

const CLICKS_BEFORE_TIP = 3;

const FINISHED_MARK = 'finished';

function readStorageKey(id: ShortcutID): string {
  return `deeply-shortcut-tip-${id}`;
}

export function rememberShortcutUse(id: ShortcutID) {
  saveBrowserValue(readStorageKey(id), FINISHED_MARK);
}

export function countShortcutClick(id: ShortcutID): boolean {
  const saved = readBrowserValue(readStorageKey(id));
  if (saved === FINISHED_MARK) return false;
  const clickCount = (Number(saved) || 0) + 1;
  const isTipDue = clickCount >= CLICKS_BEFORE_TIP;
  saveBrowserValue(readStorageKey(id), isTipDue ? FINISHED_MARK : String(clickCount));
  return isTipDue;
}
