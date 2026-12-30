import { useState } from 'react';

import { useShortcuts } from '../lib/shortcutHooks';
import { ShortcutsDialog } from './ShortcutsDialog';

export const ShortcutsHelp = () => {
  const [isOpen, setIsOpen] = useState(false);
  useShortcuts({ 'show-shortcuts': () => setIsOpen(true) });
  return isOpen ? <ShortcutsDialog onClose={() => setIsOpen(false)} /> : null;
};
