import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { EMPTY_SELECTION_HOLD, readNextSelectionHold } from './selectionHold';

import type { SelectionHold, SelectionHoldEvent } from '../types';

const quote = { text: 'a subscribed query reads the messages index' };

function replay(events: SelectionHoldEvent<typeof quote>[]): SelectionHold<typeof quote> {
  return events.reduce<SelectionHold<typeof quote>>(readNextSelectionHold, EMPTY_SELECTION_HOLD);
}

describe('selection hold', () => {
  it('shows the actions once the selection settles inside a reply', () => {
    assert.equal(replay([{ kind: 'read', selection: quote, isCollapsed: false }]).selection, quote);
  });

  it('keeps the actions after the phone clears the selection on the first tap', () => {
    const hold = replay([
      { kind: 'press', isTouch: true, isOnActions: false },
      { kind: 'read', selection: quote, isCollapsed: false },
      { kind: 'read', selection: null, isCollapsed: true }
    ]);
    assert.equal(hold.selection, quote);
    assert.equal(hold.hasLostNativeSelection, true);
  });

  it('keeps the actions while they are being pressed, even if the selection collapses', () => {
    const hold = replay([
      { kind: 'read', selection: quote, isCollapsed: false },
      { kind: 'press', isTouch: false, isOnActions: true },
      { kind: 'read', selection: null, isCollapsed: true }
    ]);
    assert.equal(hold.selection, quote);
  });

  it('hides the actions when a mouse user clears the selection', () => {
    const hold = replay([
      { kind: 'read', selection: quote, isCollapsed: false },
      { kind: 'read', selection: null, isCollapsed: true }
    ]);
    assert.equal(hold.selection, null);
  });

  it('hides the actions on a tap anywhere else', () => {
    const hold = replay([
      { kind: 'press', isTouch: true, isOnActions: false },
      { kind: 'read', selection: quote, isCollapsed: false },
      { kind: 'press', isTouch: true, isOnActions: false }
    ]);
    assert.equal(hold.selection, null);
  });

  it('hides the actions when the new selection is outside any reply', () => {
    const hold = replay([
      { kind: 'press', isTouch: true, isOnActions: false },
      { kind: 'read', selection: quote, isCollapsed: false },
      { kind: 'read', selection: null, isCollapsed: false }
    ]);
    assert.equal(hold.selection, null);
  });

  it('takes the newest selection and shows it with the native highlight', () => {
    const newer = { text: 'the query for A stays as it is' };
    const hold = replay([
      { kind: 'read', selection: quote, isCollapsed: false },
      { kind: 'read', selection: newer, isCollapsed: false }
    ]);
    assert.equal(hold.selection, newer);
    assert.equal(hold.hasLostNativeSelection, false);
  });
});
