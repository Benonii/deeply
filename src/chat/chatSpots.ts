import { readChatPath } from '../lib/routes';
import { PANE_MODULE_PARAMETER } from './paneParams';

import type { ChatSpot } from '../types';

const SPOT_KEY_PREFIX = 'deeply-chat-spot:';

const RESTORE_WINDOW_MILLISECONDS = 5000;

const EMPTY_SPOT: ChatSpot = { paneModule: null, scrollTops: {} };

const restoreRequests = new Map<string, number>();

export function readChatSpot(chatId: string): ChatSpot {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(`${SPOT_KEY_PREFIX}${chatId}`) ?? 'null');
    return stored && typeof stored === 'object' ? { ...EMPTY_SPOT, ...(stored as Partial<ChatSpot>) } : EMPTY_SPOT;
  } catch (caughtError) {
    console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
    return EMPTY_SPOT;
  }
}

function writeChatSpot(chatId: string, spot: ChatSpot) {
  try {
    sessionStorage.setItem(`${SPOT_KEY_PREFIX}${chatId}`, JSON.stringify(spot));
  } catch (caughtError) {
    console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
  }
}

export function saveChatScroll(chatId: string, part: string, scrollTop: number) {
  const spot = readChatSpot(chatId);
  writeChatSpot(chatId, { ...spot, scrollTops: { ...spot.scrollTops, [part]: Math.round(scrollTop) } });
}

export function saveChatPaneModule(chatId: string, paneModule: string | null) {
  const spot = readChatSpot(chatId);
  if (spot.paneModule !== paneModule) writeChatSpot(chatId, { ...spot, paneModule });
}

export function readChatSpotPath(chatId: string): string {
  const { paneModule } = readChatSpot(chatId);
  const path = readChatPath(chatId);
  return paneModule ? `${path}?${PANE_MODULE_PARAMETER}=${encodeURIComponent(paneModule)}` : path;
}

export function requestChatSpotRestore(chatId: string) {
  restoreRequests.set(chatId, Date.now());
}

export function readRestoreTarget(chatId: string, part: string): number | null {
  const requestedAt = restoreRequests.get(chatId);
  if (requestedAt === undefined || Date.now() - requestedAt > RESTORE_WINDOW_MILLISECONDS) return null;
  return readChatSpot(chatId).scrollTops[part] ?? null;
}
