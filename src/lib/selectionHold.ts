import type { SelectionHold, SelectionHoldEvent } from '../types';

export const EMPTY_SELECTION_HOLD: SelectionHold<never> = {
  selection: null,
  isTouch: false,
  isPressingActions: false,
  hasLostNativeSelection: false
};

function readSettledSelection<Selection>(
  hold: SelectionHold<Selection>,
  selection: Selection | null,
  isCollapsed: boolean
): SelectionHold<Selection> {
  if (selection) return { ...hold, selection, hasLostNativeSelection: false };
  const shouldKeep = isCollapsed && hold.selection !== null && (hold.isTouch || hold.isPressingActions);
  if (shouldKeep) return { ...hold, hasLostNativeSelection: true };
  return { ...hold, selection: null, hasLostNativeSelection: false };
}

export function readNextSelectionHold<Selection>(
  hold: SelectionHold<Selection>,
  event: SelectionHoldEvent<Selection>
): SelectionHold<Selection> {
  if (event.kind === 'read') return readSettledSelection(hold, event.selection, event.isCollapsed);
  if (event.kind === 'clear') return { ...EMPTY_SELECTION_HOLD, isTouch: hold.isTouch };
  if (event.isOnActions) return { ...hold, isPressingActions: true };
  return { ...EMPTY_SELECTION_HOLD, isTouch: event.isTouch };
}
