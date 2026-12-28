import { serverUrl } from '@farm.js/native';

import { fetchUntilAnswered, readRetryDelay } from '../platform/steadyConvexToken';

import type { TokenAnswer } from './types';

const TOKEN_PATH = '/api/auth/convex/token';

const VERIFY_PATH = '/api/auth/one-time-token/verify';

const SIGN_OUT_PATH = '/api/auth/sign-out';

const SIGNED_OUT_STATUSES = new Set([401, 403]);

function waitForRetry(attempt: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, readRetryDelay(attempt)));
}

async function requestToken(): Promise<TokenAnswer> {
  const response = await fetch(serverUrl(TOKEN_PATH), { credentials: 'include' });
  if (SIGNED_OUT_STATUSES.has(response.status)) return { kind: 'signed out' };
  if (!response.ok) throw new Error(`The sign-in check answered ${response.status}.`);
  const answer = (await response.json()) as { token?: string } | null;
  return answer?.token ? { kind: 'token', token: answer.token } : { kind: 'signed out' };
}

export function fetchSessionToken(): Promise<TokenAnswer> {
  return fetchUntilAnswered(requestToken, waitForRetry);
}

async function postToAccount(path: string, body: object): Promise<void> {
  const response = await fetch(serverUrl(path), {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json', origin: new URL(serverUrl('/')).origin },
    body: JSON.stringify(body)
  });
  if (!response.ok) throw new Error(`The account service answered ${response.status}.`);
}

export function postOneTimeToken(token: string): Promise<void> {
  return postToAccount(VERIFY_PATH, { token });
}

export function postSignOut(): Promise<void> {
  return postToAccount(SIGN_OUT_PATH, {});
}
