import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { saveSignedOutDraft, takeSignedOutDraft } from './signedOutDraft';

function installSessionStorage() {
  const storedItems = new Map<string, string>();
  Object.assign(globalThis, {
    sessionStorage: {
      getItem: (key: string) => storedItems.get(key) ?? null,
      setItem: (key: string, storedText: string) => storedItems.set(key, storedText),
      removeItem: (key: string) => storedItems.delete(key)
    }
  });
}

describe('signed out draft', () => {
  beforeEach(installSessionStorage);

  it('hands the typed question back once after sign-in', () => {
    saveSignedOutDraft('  How do hash maps work?  ');
    assert.equal(takeSignedOutDraft(), 'How do hash maps work?');
    assert.equal(takeSignedOutDraft(), null);
  });

  it('keeps nothing for a blank draft', () => {
    saveSignedOutDraft('   ');
    assert.equal(takeSignedOutDraft(), null);
  });
});
