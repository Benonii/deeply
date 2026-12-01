import { useCallback, useEffect, useReducer, useRef } from 'react';

import { EMPTY_SELECTION_HOLD, readNextSelectionHold } from './selectionHold';

import type { RefObject } from 'react';
import type { SelectionHold, SelectionHoldEvent } from '../types';

const SETTLE_MILLISECONDS = 80;

function isTouchPointer(event: PointerEvent): boolean {
  return event.pointerType !== 'mouse';
}

function isInside(reference: RefObject<HTMLElement | null>, target: EventTarget | null): boolean {
  return target instanceof Node && (reference.current?.contains(target) ?? false);
}

export function useSelectionHold<Selection>(
  readSelection: () => Selection | null,
  actionsReference: RefObject<HTMLElement | null>
) {
  const [hold, dispatch] = useReducer(
    (current: SelectionHold<Selection>, event: SelectionHoldEvent<Selection>) => readNextSelectionHold(current, event),
    EMPTY_SELECTION_HOLD
  );
  const readReference = useRef(readSelection);
  const hasLostNativeSelectionReference = useRef(hold.hasLostNativeSelection);
  useEffect(() => {
    readReference.current = readSelection;
    hasLostNativeSelectionReference.current = hold.hasLostNativeSelection;
  });
  useEffect(() => {
    let timer = 0;
    let isMouseDragging = false;
    const read = () => {
      window.clearTimeout(timer);
      const selection = window.getSelection();
      dispatch({ kind: 'read', selection: readReference.current(), isCollapsed: !selection || selection.isCollapsed });
    };
    const schedule = () => {
      window.clearTimeout(timer);
      if (!isMouseDragging) timer = window.setTimeout(read, SETTLE_MILLISECONDS);
    };
    const press = (event: PointerEvent) => {
      const isOnActions = isInside(actionsReference, event.target);
      isMouseDragging = !isTouchPointer(event) && !isOnActions;
      dispatch({ kind: 'press', isTouch: isTouchPointer(event), isOnActions });
    };
    const finishDrag = () => {
      if (!isMouseDragging) return;
      isMouseDragging = false;
      schedule();
    };
    const follow = () => {
      if (hasLostNativeSelectionReference.current) dispatch({ kind: 'clear' });
      else if (!isMouseDragging) read();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dispatch({ kind: 'clear' });
    };
    document.addEventListener('selectionchange', schedule);
    document.addEventListener('select', schedule, true);
    document.addEventListener('pointerdown', press, true);
    document.addEventListener('pointerup', finishDrag, true);
    document.addEventListener('pointercancel', finishDrag, true);
    document.addEventListener('scroll', follow, { capture: true, passive: true });
    document.addEventListener('keydown', closeOnEscape);
    window.addEventListener('resize', follow);
    window.addEventListener('blur', finishDrag);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('selectionchange', schedule);
      document.removeEventListener('select', schedule, true);
      document.removeEventListener('pointerdown', press, true);
      document.removeEventListener('pointerup', finishDrag, true);
      document.removeEventListener('pointercancel', finishDrag, true);
      document.removeEventListener('scroll', follow, { capture: true });
      document.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('resize', follow);
      window.removeEventListener('blur', finishDrag);
    };
  }, [actionsReference]);
  const clear = useCallback(() => dispatch({ kind: 'clear' }), []);
  return { selection: hold.selection, hasLostNativeSelection: hold.hasLostNativeSelection, clear };
}
