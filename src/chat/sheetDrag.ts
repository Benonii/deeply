export const SHEET_DRAG_ZONE_SELECTOR = '.cpane-grab, .cpane-head-sheet';

export const SHEET_DRAG_IGNORE_SELECTOR = 'input, select, textarea, [role="menu"], .cpane-menu-list';

export const SHEET_DRAG_START_DISTANCE = 6;

export const SHEET_RELEASE_PAUSE_MILLISECONDS = 120;

export const SHEET_FLICK_VELOCITY = 0.5;

export const SHEET_CLOSE_SHARE = 0.3;

export const SHEET_SETTLE_MILLISECONDS = 280;

export function shouldStartSheetDrag(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return target.closest(SHEET_DRAG_ZONE_SELECTOR) !== null && target.closest(SHEET_DRAG_IGNORE_SELECTOR) === null;
}

export function readReleaseVelocity(velocity: number, millisecondsSinceLastMove: number): number {
  return millisecondsSinceLastMove > SHEET_RELEASE_PAUSE_MILLISECONDS ? 0 : velocity;
}

export function shouldCloseSheet(offset: number, velocity: number, sheetHeight: number): boolean {
  if (velocity > SHEET_FLICK_VELOCITY) return true;
  if (velocity < -SHEET_FLICK_VELOCITY) return false;
  return offset > sheetHeight * SHEET_CLOSE_SHARE;
}

export function readDragVelocity(previousVelocity: number, distance: number, milliseconds: number): number {
  if (milliseconds <= 0) return previousVelocity;
  return previousVelocity * 0.4 + (distance / milliseconds) * 0.6;
}
