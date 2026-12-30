import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { getProgress, setProgress } from '../engine/progress';
import { deviceId, readProgressHydration, readSettledLearner, settleBrowserLearner } from './browserLearner';

const finishedModule = { done: { 'course:one': true }, challenges: {} };
const noProgress = { done: {}, challenges: {} };

describe('settleBrowserLearner', () => {
  beforeEach(() => settleBrowserLearner(null));

  it('keeps what a visitor did before signing in', () => {
    setProgress(finishedModule);
    const visitorDevice = deviceId();
    settleBrowserLearner('first');
    assert.deepEqual(getProgress(), finishedModule);
    assert.equal(deviceId(), visitorDevice);
  });

  it('clears the progress and the device id when the learner signs out', () => {
    settleBrowserLearner('first');
    setProgress(finishedModule);
    const firstDevice = deviceId();
    settleBrowserLearner(null);
    assert.deepEqual(getProgress(), noProgress);
    assert.notEqual(deviceId(), firstDevice);
  });

  it('clears them when another account replaces the first', () => {
    settleBrowserLearner('first');
    setProgress(finishedModule);
    settleBrowserLearner('second');
    assert.deepEqual(getProgress(), noProgress);
  });

  it('keeps them when the same account loads again', () => {
    settleBrowserLearner('first');
    setProgress(finishedModule);
    settleBrowserLearner('first');
    assert.deepEqual(getProgress(), finishedModule);
  });
});

describe('deviceId', () => {
  it('stays the same for the visit when the browser stores nothing', () => {
    assert.equal(deviceId(), deviceId());
    assert.notEqual(deviceId(), 'anon');
  });
});

describe('readSettledLearner', () => {
  const account = { userId: 'first' };

  it('waits until sign-in and the account agree', () => {
    assert.equal(readSettledLearner(true, false, null), undefined);
    assert.equal(readSettledLearner(false, true, undefined), undefined);
    assert.equal(readSettledLearner(false, true, null), undefined);
    assert.equal(readSettledLearner(false, false, account), undefined);
  });

  it('gives the account, or null for a visitor', () => {
    assert.equal(readSettledLearner(false, true, account), 'first');
    assert.equal(readSettledLearner(false, false, null), null);
  });
});

describe('readProgressHydration', () => {
  it('saves a module finished before the saved progress arrived, when the account has none yet', () => {
    assert.deepEqual(readProgressHydration(null, finishedModule), { kind: 'save', progress: finishedModule });
  });

  it('saves nothing for a new account with no progress', () => {
    assert.deepEqual(readProgressHydration(null, noProgress), { kind: 'none' });
  });

  it('merges saved progress with what this browser did', () => {
    const saved = { done: { 'course:two': true }, challenges: { 'course:two:challenge': true } };
    assert.deepEqual(readProgressHydration(saved, finishedModule), {
      kind: 'merge',
      progress: { done: { 'course:two': true, 'course:one': true }, challenges: { 'course:two:challenge': true } }
    });
  });
});
