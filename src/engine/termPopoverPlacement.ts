import type { HorizontalBounds, TermPopoverPlacement, TermPopoverPlacementInput } from '../types';

export const TERM_POPOVER_GAP = 10;
export const VIEWPORT_MARGIN = 12;

export function readVisibleBounds(anchorElement: HTMLElement): HorizontalBounds {
  const bounds = { left: 0, right: window.innerWidth };
  for (let ancestor = anchorElement.parentElement; ancestor; ancestor = ancestor.parentElement) {
    const style = getComputedStyle(ancestor);
    if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
    const rectangle = ancestor.getBoundingClientRect();
    bounds.left = Math.max(bounds.left, rectangle.left);
    bounds.right = Math.min(bounds.right, rectangle.right);
  }
  return { left: bounds.left + VIEWPORT_MARGIN, right: bounds.right - VIEWPORT_MARGIN };
}

export function placeTermPopover({
  anchor,
  popoverSize,
  bounds,
  viewport
}: TermPopoverPlacementInput): TermPopoverPlacement {
  const spaceBelow = viewport.height - VIEWPORT_MARGIN - anchor.bottom - TERM_POPOVER_GAP;
  const spaceAbove = anchor.top - TERM_POPOVER_GAP - VIEWPORT_MARGIN;
  const fitsBelow = popoverSize.height <= spaceBelow;
  const side = fitsBelow || spaceBelow >= spaceAbove ? 'below' : 'above';
  const top = side === 'below' ? anchor.bottom + TERM_POPOVER_GAP : anchor.top - TERM_POPOVER_GAP - popoverSize.height;
  const rightmostLeft = Math.max(bounds.left, bounds.right - popoverSize.width);
  const left = Math.min(Math.max(anchor.left, bounds.left), rightmostLeft);
  return { top, left, side };
}
