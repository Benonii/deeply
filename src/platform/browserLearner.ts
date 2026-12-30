import { setProgress } from '../engine/progress';

import type { Progress } from '../engine/progress';
import { readBrowserValue, removeBrowserValue, saveBrowserValue } from '../lib/browserStorage';

const DEVICE_KEY = 'convex-academy-device';
const OWNER_KEY = 'deeply-progress-owner';

let tabOwner: string | null = null;

export function deviceId(): string {
  const saved = readBrowserValue(DEVICE_KEY);
  if (saved) return saved;
  const created = Math.random().toString(36).slice(2) + Date.now().toString(36);
  saveBrowserValue(DEVICE_KEY, created);
  return created;
}

export function readSettledLearner(
  isAuthLoading: boolean,
  isAuthenticated: boolean,
  account: { userId: string } | null | undefined
): string | null | undefined {
  if (isAuthLoading || account === undefined) return undefined;
  if (isAuthenticated !== (account !== null)) return undefined;
  return account?.userId ?? null;
}

export function settleBrowserLearner(userId: string | null) {
  const previousOwners = [tabOwner, readBrowserValue(OWNER_KEY)];
  if (previousOwners.some((owner) => owner !== null && owner !== userId)) {
    removeBrowserValue(DEVICE_KEY);
    setProgress({ done: {}, challenges: {} });
  }
  tabOwner = userId;
  if (userId) saveBrowserValue(OWNER_KEY, userId);
  else removeBrowserValue(OWNER_KEY);
}

export type ProgressHydration =
  | { kind: 'merge'; progress: Progress }
  | { kind: 'save'; progress: Progress }
  | { kind: 'none' };

export function readProgressHydration(saved: Progress | null, local: Progress): ProgressHydration {
  if (saved)
    return {
      kind: 'merge',
      progress: { done: { ...saved.done, ...local.done }, challenges: { ...saved.challenges, ...local.challenges } }
    };
  const hasLocalProgress = Object.keys(local.done).length > 0 || Object.keys(local.challenges).length > 0;
  return hasLocalProgress ? { kind: 'save', progress: local } : { kind: 'none' };
}
