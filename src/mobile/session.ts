import { useSyncExternalStore } from 'react';
import { ConvexReactClient } from 'convex/react';
import { anyApi } from 'convex/server';

import { fetchSessionToken, postSignOut } from './accountRequests';
import { APP_CONVEX_URL } from './deployment';

import type { SessionStatus } from './types';

export const appClient = new ConvexReactClient(APP_CONVEX_URL, { unsavedChangesWarning: false });

let status: SessionStatus = 'loading';

let hasStarted = false;

let currentToken: string | null = null;

const listeners = new Set<() => void>();

function setStatus(nextStatus: SessionStatus) {
  if (status === nextStatus) return;
  status = nextStatus;
  for (const listener of listeners) listener();
}

async function readToken({ forceRefreshToken }: { forceRefreshToken: boolean }): Promise<string | null> {
  if (currentToken !== null && !forceRefreshToken) return currentToken;
  const answer = await fetchSessionToken();
  currentToken = answer.kind === 'token' ? answer.token : null;
  return currentToken;
}

function followSignIn(isSignedIn: boolean) {
  if (isSignedIn) appClient.mutation(anyApi.wallet.ensure, {}).catch(() => {});
  setStatus(isSignedIn ? 'signedIn' : 'signedOut');
}

export function connectSession() {
  hasStarted = true;
  currentToken = null;
  setStatus('loading');
  appClient.setAuth(readToken, followSignIn);
}

export function startSession() {
  if (!hasStarted) connectSession();
}

export async function endSession(): Promise<void> {
  await postSignOut();
  currentToken = null;
  appClient.clearAuth();
  setStatus('signedOut');
}

export async function readFreshToken(): Promise<string | null> {
  const answer = await fetchSessionToken();
  return answer.kind === 'token' ? answer.token : null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSessionStatus(): SessionStatus {
  return useSyncExternalStore(subscribe, () => status);
}
