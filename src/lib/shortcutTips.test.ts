import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { countShortcutClick, rememberShortcutUse } from './shortcutTips';

describe('countShortcutClick', () => {
  it('asks for one tip on the third click and never again', () => {
    const clicks = [1, 2, 3, 4, 5, 6].map(() => countShortcutClick('toggle-chat'));
    assert.deepEqual(clicks, [false, false, true, false, false, false]);
  });

  it('stays quiet for someone who already used the keys', () => {
    rememberShortcutUse('next-module');
    const clicks = [1, 2, 3].map(() => countShortcutClick('next-module'));
    assert.deepEqual(clicks, [false, false, false]);
  });
});
