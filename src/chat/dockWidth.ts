export const DOCK_MIN_WIDTH = 320;
export const COURSE_MIN_WIDTH = 440;
export const DOCK_KEYBOARD_STEP = 24;
export const DOCK_WIDTH_KEY = 'deeply-chat-dock-width';

export function clampDockWidth(requestedWidth: number, splitWidth: number): number {
  const largestWidth = Math.max(DOCK_MIN_WIDTH, splitWidth - COURSE_MIN_WIDTH);
  return Math.round(Math.min(Math.max(requestedWidth, DOCK_MIN_WIDTH), largestWidth));
}

export function readStoredDockWidth(storedValue: string | null): number | null {
  if (storedValue === null) return null;
  const width = Number(storedValue);
  return Number.isFinite(width) && width >= DOCK_MIN_WIDTH ? Math.round(width) : null;
}
