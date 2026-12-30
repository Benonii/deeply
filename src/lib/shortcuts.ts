import type { Shortcut, ShortcutID, ShortcutKeyPress } from '../types';

export const SHORTCUTS: Shortcut[] = [
  { id: 'new-chat', key: 'o', label: 'New chat', place: 'Anywhere', worksWithShift: true },
  { id: 'open-palette', key: 'k', label: 'Search or run a command', place: 'Anywhere' },
  { id: 'toggle-sidebar', key: 'b', label: 'Expand or collapse the sidebar', place: 'Anywhere' },
  { id: 'show-shortcuts', key: '/', label: 'Show these shortcuts', place: 'Anywhere' },
  { id: 'toggle-chat', key: 'j', label: 'Show or hide the chat', place: 'In a course' },
  { id: 'next-module', key: '.', label: 'Next module', place: 'In a course' },
  { id: 'previous-module', key: ',', label: 'Previous module', place: 'In a course' },
  { id: 'toggle-course', key: ';', label: 'Open or close the course', place: 'In a course' },
  { id: 'toggle-resources', key: "'", label: 'Videos and articles', place: 'In a course' }
];

const TYPED_KEY_PATTERN = /^[\x20-\x7e]$/;

const LETTER_PATTERN = /^[a-z]$/;

const KEYS_BY_POSITION: Record<string, string> = {
  KeyO: 'o',
  KeyK: 'k',
  KeyB: 'b',
  KeyJ: 'j',
  Slash: '/',
  Period: '.',
  Comma: ',',
  Semicolon: ';',
  Quote: "'"
};

function readPressedKey({ key, code }: ShortcutKeyPress): string | undefined {
  return TYPED_KEY_PATTERN.test(key) ? key.toLowerCase() : KEYS_BY_POSITION[code];
}

function isShiftAllowed(shortcut: Shortcut): boolean {
  return shortcut.worksWithShift === true || !LETTER_PATTERN.test(shortcut.key);
}

export function matchShortcut(keyPress: ShortcutKeyPress, isApple: boolean): ShortcutID | null {
  const { ctrlKey, metaKey, altKey, shiftKey, isComposing } = keyPress;
  const isCommandHeld = isApple ? metaKey && !ctrlKey : ctrlKey && !metaKey;
  if (!isCommandHeld || altKey || isComposing) return null;
  const pressedKey = readPressedKey(keyPress);
  const shortcut = SHORTCUTS.find(({ key }) => key === pressedKey);
  if (!shortcut || (shiftKey && !isShiftAllowed(shortcut))) return null;
  return shortcut.id;
}

export function listShortcutKeys(id: ShortcutID, isApple: boolean): string[] {
  const key = SHORTCUTS.find((shortcut) => shortcut.id === id)?.key ?? '';
  return [isApple ? '⌘' : 'Ctrl', key.toUpperCase()];
}
