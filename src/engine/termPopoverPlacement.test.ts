import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { placeTermPopover } from './termPopoverPlacement';

const viewport = { width: 1440, height: 800 };
const popoverSize = { width: 300, height: 164 };
const bounds = { left: 12, right: 1428 };

describe('term popover placement', () => {
  it('opens below the term when there is room', () => {
    const anchor = { top: 200, bottom: 224, left: 500 };
    assert.deepEqual(placeTermPopover({ anchor, popoverSize, bounds, viewport }), {
      top: 234,
      left: 500,
      side: 'below'
    });
  });

  it('flips above the term when the card would run past the bottom of the screen', () => {
    const anchor = { top: 740, bottom: 764, left: 500 };
    assert.deepEqual(placeTermPopover({ anchor, popoverSize, bounds, viewport }), {
      top: 566,
      left: 500,
      side: 'above'
    });
  });

  it('stays below when neither side has full room and below has more space', () => {
    const anchor = { top: 100, bottom: 124, left: 500 };
    const tallPopover = { width: 300, height: 700 };
    assert.equal(placeTermPopover({ anchor, popoverSize: tallPopover, bounds, viewport }).side, 'below');
  });

  it('keeps the card inside the visible column on the right edge', () => {
    const anchor = { top: 200, bottom: 224, left: 1300 };
    assert.equal(placeTermPopover({ anchor, popoverSize, bounds, viewport }).left, 1128);
  });

  it('keeps the card inside the visible column on the left edge', () => {
    const anchor = { top: 200, bottom: 224, left: 2 };
    assert.equal(placeTermPopover({ anchor, popoverSize, bounds, viewport }).left, 12);
  });
});
