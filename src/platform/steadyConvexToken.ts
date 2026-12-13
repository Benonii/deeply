import type { AuthClient } from '../lib/authClient';

type ConvexTokenFetch = AuthClient['convex']['token'];

const SIGNED_OUT_STATUSES = new Set([401, 403]);

const FIRST_RETRY_DELAY_MS = 1000;

const LONGEST_RETRY_DELAY_MS = 30000;

function isFinalTokenAnswer(answer: unknown): boolean {
  if (typeof answer !== 'object' || answer === null || !('error' in answer)) return true;
  const { error } = answer;
  if (typeof error !== 'object' || error === null) return true;
  return 'status' in error && typeof error.status === 'number' && SIGNED_OUT_STATUSES.has(error.status);
}

export function readRetryDelay(attempt: number): number {
  return Math.min(FIRST_RETRY_DELAY_MS * 2 ** attempt, LONGEST_RETRY_DELAY_MS);
}

function waitForRetry(attempt: number): Promise<void> {
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      window.removeEventListener('online', finish);
      resolve();
    };
    const timer = navigator.onLine ? setTimeout(finish, readRetryDelay(attempt)) : undefined;
    window.addEventListener('online', finish);
  });
}

export async function fetchUntilAnswered<Answer>(
  fetchAnswer: () => Promise<Answer>,
  waitToRetry: (attempt: number) => Promise<void>
): Promise<Answer> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const answer = await fetchAnswer();
      if (isFinalTokenAnswer(answer)) return answer;
    } catch {}
    await waitToRetry(attempt);
  }
}

export function withSteadyConvexToken(authClient: AuthClient): AuthClient {
  const steadyToken: ConvexTokenFetch = (options) =>
    fetchUntilAnswered(() => authClient.convex.token(options), waitForRetry);
  const steadyConvex = new Proxy(authClient.convex, {
    get: (target, key, receiver) => (key === 'token' ? steadyToken : Reflect.get(target, key, receiver))
  });
  return new Proxy(authClient, {
    get: (target, key, receiver) => (key === 'convex' ? steadyConvex : Reflect.get(target, key, receiver))
  });
}
