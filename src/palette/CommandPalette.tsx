import { useState } from 'react';

import { useShortcuts } from '../lib/shortcutHooks';
import { PaletteDialog } from './PaletteDialog';

import type { PaletteCourse } from '../types';

interface CommandPaletteProps {
  course: PaletteCourse | null;
  openChatID: string | undefined;
  onAsk: (question: string) => void;
}

export const CommandPalette = (props: CommandPaletteProps) => {
  const [isOpen, setIsOpen] = useState(false);
  useShortcuts({ 'open-palette': () => setIsOpen(true) });
  return isOpen ? <PaletteDialog {...props} onClose={() => setIsOpen(false)} /> : null;
};
