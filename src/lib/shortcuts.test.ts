import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SHORTCUTS, listShortcutKeys, matchShortcut } from './shortcuts';

import type { ShortcutKeyPress } from '../types';

function pressKey(changes: Partial<ShortcutKeyPress>): ShortcutKeyPress {
  return {
    key: '',
    code: '',
    ctrlKey: true,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    isComposing: false,
    ...changes
  };
}

describe('matchShortcut', () => {
  it('finds every shortcut by its key and gives each a key of its own', () => {
    for (const { id, key } of SHORTCUTS) assert.equal(matchShortcut(pressKey({ key }), false), id);
    assert.equal(new Set(SHORTCUTS.map(({ key }) => key)).size, SHORTCUTS.length);
  });

  it('uses Command on Apple computers and Control elsewhere', () => {
    const commandPress = pressKey({ key: 'j', ctrlKey: false, metaKey: true });
    assert.equal(matchShortcut(commandPress, true), 'toggle-chat');
    assert.equal(matchShortcut(commandPress, false), null);
    assert.equal(matchShortcut(pressKey({ key: 'j' }), true), null);
  });

  it('leaves plain typing, Alt combinations and input method keys alone', () => {
    assert.equal(matchShortcut(pressKey({ key: 'j', ctrlKey: false }), false), null);
    assert.equal(matchShortcut(pressKey({ key: ';', altKey: true }), false), null);
    assert.equal(matchShortcut(pressKey({ key: 'j', isComposing: true }), false), null);
  });

  it('accepts Shift for a new chat but leaves other Shift letters to the browser', () => {
    assert.equal(matchShortcut(pressKey({ key: 'O', shiftKey: true }), false), 'new-chat');
    assert.equal(matchShortcut(pressKey({ key: 'J', shiftKey: true }), false), null);
  });

  it('follows the printed letter, so paste survives on other Latin layouts', () => {
    assert.equal(matchShortcut(pressKey({ key: 'v', code: 'Period' }), false), null);
    assert.equal(matchShortcut(pressKey({ key: '/', code: 'Digit7', shiftKey: true }), false), 'show-shortcuts');
  });

  it('falls back to the key position when the key types no Latin character', () => {
    assert.equal(matchShortcut(pressKey({ key: 'ጀ', code: 'KeyJ' }), false), 'toggle-chat');
    assert.equal(matchShortcut(pressKey({ key: 'Dead', code: 'Quote' }), false), 'toggle-resources');
  });
});

describe('listShortcutKeys', () => {
  it('names the held key for the computer in use', () => {
    assert.deepEqual(listShortcutKeys('toggle-chat', false), ['Ctrl', 'J']);
    assert.deepEqual(listShortcutKeys('toggle-chat', true), ['⌘', 'J']);
  });
});
