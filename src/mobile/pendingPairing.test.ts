import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { forgetPendingPairing, readPendingPairing, savePendingPairing } from './pendingPairing';

const STARTED_TIME = 1_000_000;

const ONE_MINUTE = 60_000;

describe('a sign-in that waits for the browser', () => {
  beforeEach(() => {
    const savedTexts = new Map<string, string>();
    const storage = {
      getItem: (key: string) => savedTexts.get(key) ?? null,
      setItem: (key: string, text: string) => savedTexts.set(key, text),
      removeItem: (key: string) => savedTexts.delete(key)
    };
    Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  });

  it('is still there after Android closes the app', () => {
    savePendingPairing('ABCD2345', STARTED_TIME);
    assert.equal(readPendingPairing(STARTED_TIME + ONE_MINUTE), 'ABCD2345');
  });

  it('is gone after ten minutes', () => {
    savePendingPairing('ABCD2345', STARTED_TIME);
    assert.equal(readPendingPairing(STARTED_TIME + 11 * ONE_MINUTE), null);
  });

  it('is gone once it finished or was cancelled', () => {
    savePendingPairing('ABCD2345', STARTED_TIME);
    forgetPendingPairing();
    assert.equal(readPendingPairing(STARTED_TIME), null);
  });
});
