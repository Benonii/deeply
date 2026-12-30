import { useShortcutLabel, useShortcuts } from '../lib/shortcutHooks';
import { PaneIcon } from './PaneIcon';
import { readAdjacentModuleIndex } from './paneParams';

import type { ReactNode } from 'react';

interface PaneModuleStepsProps {
  index: number;
  moduleCount: number;
  label: ReactNode;
  onSelect: (index: number) => void;
}

export const PaneModuleSteps = ({ index, moduleCount, label, onSelect }: PaneModuleStepsProps) => {
  const previousIndex = readAdjacentModuleIndex(moduleCount, index, -1);
  const nextIndex = readAdjacentModuleIndex(moduleCount, index, 1);
  const previousKeys = useShortcutLabel('previous-module');
  const nextKeys = useShortcutLabel('next-module');
  const selectPrevious = previousIndex === null ? undefined : () => onSelect(previousIndex);
  const selectNext = nextIndex === null ? undefined : () => onSelect(nextIndex);
  useShortcuts({ 'previous-module': selectPrevious, 'next-module': selectNext });
  return (
    <div className="cpane-steps">
      <button
        className="cpane-button"
        type="button"
        aria-label="Previous module"
        title={`Previous module (${previousKeys})`}
        data-shortcut-id="previous-module"
        disabled={previousIndex === null}
        onClick={selectPrevious}
      >
        <PaneIcon name="previous" />
      </button>
      {label}
      <button
        className="cpane-button"
        type="button"
        aria-label="Next module"
        title={`Next module (${nextKeys})`}
        data-shortcut-id="next-module"
        disabled={nextIndex === null}
        onClick={selectNext}
      >
        <PaneIcon name="next" />
      </button>
    </div>
  );
};
