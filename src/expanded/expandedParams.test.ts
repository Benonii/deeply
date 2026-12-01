import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { INITIAL_SEEN_STATE, hasUnseenMessage, isChatDrawerParameterOpen } from './expandedParams';
import { isInsideCourse, readBackToChatPath, readChatDrawerParameter } from './expandedParams';
import { readExpandedHref, readModuleProgress, readNextSeenState } from './expandedParams';
import { readSectionFromPath, readSectionModuleIndex } from './expandedParams';

import type { ChatDrawerSeenState, ModuleProgressInput } from '../types';

const moduleIds = ['mental-model', 'internals', 'patterns'];

function settle(state: ChatDrawerSeenState, updatedAt: number | undefined, isOpen: boolean): ChatDrawerSeenState {
  return readNextSeenState(state, updatedAt, isOpen);
}

describe('chat drawer param', () => {
  it('opens only on ?chat=1 and writes the param back the same way', () => {
    assert.equal(isChatDrawerParameterOpen('1'), true);
    assert.equal(isChatDrawerParameterOpen('0'), false);
    assert.equal(isChatDrawerParameterOpen(''), false);
    assert.equal(isChatDrawerParameterOpen(null), false);
    assert.equal(readChatDrawerParameter(true), '1');
    assert.equal(readChatDrawerParameter(false), null);
  });

  it('keeps the drawer open on links inside the course', () => {
    assert.equal(readExpandedHref('/g/vaults/m/internals', true), '/g/vaults/m/internals?chat=1');
    assert.equal(readExpandedHref('/g/vaults/m/internals', false), '/g/vaults/m/internals');
    assert.equal(isInsideCourse('/g/vaults', '/g/vaults'), true);
    assert.equal(isInsideCourse('/g/vaults', '/g/vaults/p/challenges'), true);
    assert.equal(isInsideCourse('/g/vaults', '/g/vaults-two/m/internals'), false);
    assert.equal(isInsideCourse('/g/vaults', '/chat/abc'), false);
  });
});

describe('readSectionFromPath', () => {
  it('reads the module or practice page from the address, so switching needs no new page load', () => {
    assert.deepEqual(readSectionFromPath('/g/vaults', '/g/vaults/m/internals'), { kind: 'm', id: 'internals' });
    assert.deepEqual(
      readSectionFromPath('/g/crdts-and-local-first-sync', '/g/crdts-and-local-first-sync/p/challenges'),
      { kind: 'p', id: 'challenges' }
    );
    assert.deepEqual(readSectionFromPath('/g/vaults', '/g/vaults/m/key%20derivation/'), {
      kind: 'm',
      id: 'key derivation'
    });
  });

  it('treats the course root and unknown paths as the overview', () => {
    assert.equal(readSectionFromPath('/g/vaults', '/g/vaults'), undefined);
    assert.equal(readSectionFromPath('/g/vaults', '/g/vaults/x/internals'), undefined);
  });
});

describe('back to chat', () => {
  it('returns to the pane at the module shown, by its position', () => {
    assert.equal(readSectionModuleIndex(moduleIds, { kind: 'm', id: 'internals' }), 1);
    assert.equal(readBackToChatPath('chat-1', 1), '/chat/chat-1?m=2');
  });

  it('opens the chat without a module on the overview, a practice page or an unknown module', () => {
    assert.equal(readSectionModuleIndex(moduleIds, undefined), null);
    assert.equal(readSectionModuleIndex(moduleIds, { kind: 'p', id: 'challenges' }), null);
    assert.equal(readSectionModuleIndex(moduleIds, { kind: 'm', id: 'nope' }), null);
    assert.equal(readBackToChatPath('chat-1', null), '/chat/chat-1');
  });

  it('goes home when there is no chat for the course', () => {
    assert.equal(readBackToChatPath(null, 2), '/');
  });
});

function readProgress(input: Partial<ModuleProgressInput>) {
  return readModuleProgress({
    conceptResults: [],
    checkResults: [],
    isEveryCheckListed: true,
    isMarkedDone: false,
    ...input
  });
}

describe('readModuleProgress', () => {
  it('passes a module once every concept in it is passed', () => {
    assert.equal(readProgress({ conceptResults: ['pass', 'pass'] }), 'passed');
  });

  it('marks a module in progress after any attempt, passed or failed', () => {
    assert.equal(readProgress({ conceptResults: ['pass', null] }), 'started');
    assert.equal(readProgress({ conceptResults: ['fail', null] }), 'started');
    assert.equal(readProgress({ conceptResults: ['fail', 'pass'], isMarkedDone: true }), 'started');
  });

  it('leaves an untouched module blank', () => {
    assert.equal(readProgress({ conceptResults: [null, null] }), 'new');
  });

  it('falls back to the completed mark for a module without concepts', () => {
    assert.equal(readProgress({ isMarkedDone: true }), 'passed');
    assert.equal(readProgress({}), 'new');
  });

  it('marks a module in progress once any quick check is answered', () => {
    assert.equal(readProgress({ checkResults: ['fail', null] }), 'started');
    assert.equal(readProgress({ checkResults: ['pass', null] }), 'started');
    assert.equal(readProgress({ conceptResults: [null], checkResults: ['pass'] }), 'started');
  });

  it('passes a module without concepts once every quick check in it is right', () => {
    assert.equal(readProgress({ checkResults: ['pass', 'pass'] }), 'passed');
    assert.equal(readProgress({ checkResults: ['pass', 'fail'] }), 'started');
  });

  it('does not pass a module from quick checks when its checks cannot all be listed', () => {
    assert.equal(readProgress({ checkResults: ['pass'], isEveryCheckListed: false }), 'started');
    assert.equal(readProgress({ checkResults: ['pass'], isEveryCheckListed: false, isMarkedDone: true }), 'passed');
  });

  it('keeps concepts as the pass rule when a module teaches them', () => {
    assert.equal(readProgress({ conceptResults: ['pass'], checkResults: ['fail'] }), 'passed');
    assert.equal(readProgress({ conceptResults: ['fail'], checkResults: ['pass'] }), 'started');
  });

  it('keeps an old completed mark when quick checks were answered wrong', () => {
    assert.equal(readProgress({ checkResults: ['fail'], isMarkedDone: true }), 'passed');
  });
});

describe('unseen chat messages', () => {
  it('does not show a dot for messages that were there before the page loaded', () => {
    const state = settle(INITIAL_SEEN_STATE, 100, false);
    assert.equal(hasUnseenMessage(state, 100, false), false);
  });

  it('shows a dot when a message arrives while the drawer is closed', () => {
    const state = settle(settle(INITIAL_SEEN_STATE, 100, false), 200, false);
    assert.equal(hasUnseenMessage(state, 200, false), true);
    assert.equal(hasUnseenMessage(state, 200, true), false);
  });

  it('reloads the thread when the drawer opens on a missed message, and clears the dot', () => {
    const closed = settle(settle(INITIAL_SEEN_STATE, 100, false), 200, false);
    const opened = settle(closed, 200, true);
    assert.equal(opened.version, 1);
    assert.equal(opened.seenAt, 200);
    assert.equal(hasUnseenMessage(settle(opened, 200, false), 200, false), false);
  });

  it('does not reload or show a dot for messages sent while the drawer is open', () => {
    const opened = settle(settle(INITIAL_SEEN_STATE, 100, false), 100, true);
    const afterSend = settle(opened, 300, true);
    const closed = settle(afterSend, 300, false);
    assert.equal(afterSend.version, 0);
    assert.equal(hasUnseenMessage(closed, 300, false), false);
  });

  it('starts open without a reload when the page loads with the drawer open', () => {
    const state = settle(settle(INITIAL_SEEN_STATE, undefined, true), 100, true);
    assert.equal(state.version, 0);
    assert.equal(state.seenAt, 100);
  });

  it('settles: a second pass with the same input changes nothing', () => {
    const state = settle(settle(INITIAL_SEEN_STATE, 100, false), 200, true);
    assert.deepEqual(settle(state, 200, true), state);
  });
});
