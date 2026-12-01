import type { CaretPosition, ScreenBox, ScreenPoint } from '../types';

const EDGE_INSET = 1;
const SCOPE_SELECTOR = '[data-message-id], [data-selection-scope]';
const TEXT_FIELD_SELECTOR = 'input, textarea, [contenteditable]';
const SELECTING_ATTRIBUTE = 'data-selecting';
const ACTIVE_SCOPE_ATTRIBUTE = 'data-selecting-scope';
const TOUCH_LAYOUT_QUERY = '(pointer: coarse), (max-width: 600px)';

function clamp(position: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(position, minimum), maximum);
}

export function readPointInside(point: ScreenPoint, box: ScreenBox): ScreenPoint {
  return {
    x: clamp(point.x, box.left + EDGE_INSET, box.right - EDGE_INSET),
    y: clamp(point.y, box.top + EDGE_INSET, box.bottom - EDGE_INSET)
  };
}

function isPointInside(point: ScreenPoint, box: ScreenBox): boolean {
  return point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom;
}

export function isTouchLayout(): boolean {
  return window.matchMedia(TOUCH_LAYOUT_QUERY).matches;
}

function readCaretAt({ x, y }: ScreenPoint): CaretPosition | null {
  if (typeof document.caretPositionFromPoint === 'function') {
    const position = document.caretPositionFromPoint(x, y);
    return position ? { node: position.offsetNode, offset: position.offset } : null;
  }
  const range = document.caretRangeFromPoint?.(x, y);
  return range ? { node: range.startContainer, offset: range.startOffset } : null;
}

function keepSelectionInside(scope: Element, point: ScreenPoint) {
  const selection = window.getSelection();
  if (!selection?.anchorNode || selection.isCollapsed || !scope.contains(selection.anchorNode)) return;
  const box = scope.getBoundingClientRect();
  if (isPointInside(point, box)) return;
  const caret = readCaretAt(readPointInside(point, box));
  if (!caret || !scope.contains(caret.node)) return;
  selection.setBaseAndExtent(selection.anchorNode, selection.anchorOffset, caret.node, caret.offset);
}

function readPressedScope(event: MouseEvent): Element | null {
  if (event.button !== 0 || event.shiftKey || !(event.target instanceof Element)) return null;
  if (event.target.closest(TEXT_FIELD_SELECTOR)) return null;
  return event.target.closest(SCOPE_SELECTOR);
}

export function installSelectionScope(): () => void {
  let activeScope: Element | null = null;
  const finish = () => {
    activeScope?.removeAttribute(ACTIVE_SCOPE_ATTRIBUTE);
    document.documentElement.removeAttribute(SELECTING_ATTRIBUTE);
    activeScope = null;
  };
  const start = (event: MouseEvent) => {
    finish();
    activeScope = readPressedScope(event);
    activeScope?.setAttribute(ACTIVE_SCOPE_ATTRIBUTE, '');
    if (activeScope) document.documentElement.setAttribute(SELECTING_ATTRIBUTE, '');
  };
  const release = (event: MouseEvent) => {
    if (activeScope) keepSelectionInside(activeScope, { x: event.clientX, y: event.clientY });
    finish();
  };
  document.addEventListener('mousedown', start, true);
  document.addEventListener('mouseup', release, true);
  document.addEventListener('dragend', finish, true);
  window.addEventListener('blur', finish);
  return () => {
    document.removeEventListener('mousedown', start, true);
    document.removeEventListener('mouseup', release, true);
    document.removeEventListener('dragend', finish, true);
    window.removeEventListener('blur', finish);
    finish();
  };
}
