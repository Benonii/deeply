import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { fetchUntilAnswered, readRetryDelay } from './steadyConvexToken';

interface FakeAnswer {
  token?: string;
  error: { status: number } | null;
}

function answerInTurn(steps: Array<FakeAnswer | Error>) {
  let callCount = 0;
  const fetchAnswer = async (): Promise<FakeAnswer> => {
    const step = steps[callCount];
    callCount += 1;
    if (step instanceof Error) throw step;
    return step;
  };
  return { fetchAnswer, readCallCount: () => callCount };
}

describe('fetchUntilAnswered', () => {
  it('keeps trying through network failures and server outages until a token arrives', async () => {
    const tokenAnswer = { token: 'fresh-token', error: null };
    const { fetchAnswer, readCallCount } = answerInTurn([
      new TypeError('Failed to fetch'),
      { error: { status: 503 } },
      tokenAnswer
    ]);
    const waitedAttempts: number[] = [];
    const answer = await fetchUntilAnswered(fetchAnswer, async (attempt) => {
      waitedAttempts.push(attempt);
    });
    assert.equal(answer, tokenAnswer);
    assert.equal(readCallCount(), 3);
    assert.deepEqual(waitedAttempts, [0, 1]);
  });

  it('gives up at once when the server says the session is gone', async () => {
    const signedOutAnswer = { error: { status: 401 } };
    const { fetchAnswer, readCallCount } = answerInTurn([signedOutAnswer]);
    const answer = await fetchUntilAnswered(fetchAnswer, async () => assert.fail('should not wait'));
    assert.equal(answer, signedOutAnswer);
    assert.equal(readCallCount(), 1);
  });
});

describe('readRetryDelay', () => {
  it('doubles from one second and stops at thirty', () => {
    assert.deepEqual([0, 1, 2, 4, 5, 9].map(readRetryDelay), [1000, 2000, 4000, 16000, 30000, 30000]);
  });
});
