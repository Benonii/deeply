import { useEffect } from 'react';

import { showToast } from '../engine/toast';
import { readMediaQueryMatch } from '../lib/hooks';
import { isAppleComputer } from '../lib/shortcutHooks';
import { SHORTCUTS, listShortcutKeys } from '../lib/shortcuts';
import { countShortcutClick } from '../lib/shortcutTips';

const MOUSE_MEDIA_QUERY = '(hover: hover) and (pointer: fine)';

function showTipWhenDue(event: MouseEvent) {
  const isKeyboardClick = event.detail === 0;
  if (isKeyboardClick || !(event.target instanceof Element) || !readMediaQueryMatch(MOUSE_MEDIA_QUERY)) return;
  const clickedID = event.target.closest<HTMLElement>('[data-shortcut-id]')?.dataset.shortcutId;
  const shortcut = SHORTCUTS.find(({ id }) => id === clickedID);
  if (!shortcut || !countShortcutClick(shortcut.id)) return;
  const keys = listShortcutKeys(shortcut.id, isAppleComputer()).join(' + ');
  showToast(`Tip: ${keys} does this too`, { isTip: true });
}

export const ShortcutTips = () => {
  useEffect(() => {
    document.addEventListener('click', showTipWhenDue, true);
    return () => document.removeEventListener('click', showTipWhenDue, true);
  }, []);
  return null;
};
