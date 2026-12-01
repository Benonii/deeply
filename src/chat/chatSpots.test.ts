import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import {
  readChatSpotPath,
  readRestoreTarget,
  requestChatSpotRestore,
  saveChatPaneModule,
  saveChatScroll
} from './chatSpots';

function installSessionStorage() {
  const storedItems = new Map<string, string>();
  Object.assign(globalThis, {
    sessionStorage: {
      getItem: (key: string) => storedItems.get(key) ?? null,
      setItem: (key: string, storedText: string) => storedItems.set(key, storedText)
    }
  });
}

describe('chat spots', () => {
  beforeEach(installSessionStorage);

  it('links back to the parent with the module its pane had open', () => {
    saveChatPaneModule('parent-chat', '3');
    assert.equal(readChatSpotPath('parent-chat'), '/chat/parent-chat?m=3');
    saveChatPaneModule('parent-chat', null);
    assert.equal(readChatSpotPath('parent-chat'), '/chat/parent-chat');
  });

  it('hands back the saved scroll only after a return was asked for', () => {
    saveChatScroll('scrolled-chat', 'thread', 812.4);
    saveChatScroll('scrolled-chat', 'pane:fields', 1300);
    assert.equal(readRestoreTarget('scrolled-chat', 'thread'), null);
    requestChatSpotRestore('scrolled-chat');
    assert.equal(readRestoreTarget('scrolled-chat', 'thread'), 812);
    assert.equal(readRestoreTarget('scrolled-chat', 'pane:fields'), 1300);
    assert.equal(readRestoreTarget('scrolled-chat', 'pane:other-module'), null);
  });
});
