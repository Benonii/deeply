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
  return (
    <div className="cpane-steps">
      <button
        className="cpane-button"
        type="button"
        aria-label="Previous module"
        title="Previous module"
        disabled={previousIndex === null}
        onClick={() => previousIndex !== null && onSelect(previousIndex)}
      >
        <PaneIcon name="previous" />
      </button>
      {label}
      <button
        className="cpane-button"
        type="button"
        aria-label="Next module"
        title="Next module"
        disabled={nextIndex === null}
        onClick={() => nextIndex !== null && onSelect(nextIndex)}
      >
        <PaneIcon name="next" />
      </button>
    </div>
  );
};
