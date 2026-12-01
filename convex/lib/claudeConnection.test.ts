import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { hasConnectedClaude } from './claudeConnection';

const neverConnected = { hasAppConsent: false, agentKeys: [], requests: [] };

describe('hasConnectedClaude', () => {
  it('is false for an account that never connected Claude', () => {
    assert.equal(hasConnectedClaude(neverConnected), false);
  });

  it('is false when the only requests were started in chat and never picked up', () => {
    const requests = [
      { origin: 'chat' as const, stepsDone: [] },
      { origin: 'chat' as const, stepsDone: [], isServerBuilt: true }
    ];
    assert.equal(hasConnectedClaude({ ...neverConnected, requests }), false);
  });

  it('is false for a key that was made but never used', () => {
    assert.equal(hasConnectedClaude({ ...neverConnected, agentKeys: [{}] }), false);
  });

  it('is true once Claude was connected as an app', () => {
    assert.equal(hasConnectedClaude({ ...neverConnected, hasAppConsent: true }), true);
  });

  it('is true once a key was used', () => {
    assert.equal(hasConnectedClaude({ ...neverConnected, agentKeys: [{ lastUsedAt: 5 }] }), true);
  });

  it('is true when a Claude started or picked up a course', () => {
    assert.equal(hasConnectedClaude({ ...neverConnected, requests: [{ origin: 'claude', stepsDone: [] }] }), true);
    assert.equal(
      hasConnectedClaude({ ...neverConnected, requests: [{ origin: 'chat', stepsDone: ['researching'] }] }),
      true
    );
  });
});
