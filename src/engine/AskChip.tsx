import { isTouchLayout } from '../lib/selectionScope';

import type { MouseEvent, RefObject } from 'react';
import type { AskSelection } from '../types';

interface AskChipProps {
  selection: AskSelection;
  chipReference: RefObject<HTMLDivElement | null>;
  onOpen: () => void;
  onGoDeeper: (() => void) | null;
}

const CHIP_OFFSET = 10;
const CHIP_TOUCH_OFFSET = 30;

const keepSelection = (event: MouseEvent) => event.preventDefault();

function readChipTop(selection: AskSelection, isBelow: boolean): number {
  return isBelow ? selection.bottom + CHIP_TOUCH_OFFSET : Math.max(CHIP_OFFSET, selection.top - CHIP_OFFSET);
}

export const AskChip = ({ selection, chipReference, onOpen, onGoDeeper }: AskChipProps) => {
  const isBelow = isTouchLayout();
  return (
    <div
      ref={chipReference}
      className={`ask-chips${isBelow ? ' is-below' : ''}`}
      role="toolbar"
      aria-label="Selected text"
      style={{ top: `${readChipTop(selection, isBelow)}px`, left: `${selection.left}px` }}
      onMouseDown={keepSelection}
    >
      <button type="button" className="ask-chip" onClick={onOpen}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M9.5 9a2.5 2.5 0 1 1 3.6 2.3c-.7.4-1.1 1-1.1 1.8v.4" />
          <path d="M12 17.4h.01" />
          <path d="M4 5.5h16v11H13l-4.5 3.5v-3.5H4z" />
        </svg>
        <span>Ask in chat</span>
      </button>
      {onGoDeeper && (
        <button type="button" className="ask-chip is-secondary" onClick={onGoDeeper}>
          <svg
            width="13"
            height="13"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden
          >
            <path
              d="M3.5 2.75v5.5A2.75 2.75 0 0 0 6.25 11h7M10.25 8l3 3-3 3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>Go deeper</span>
        </button>
      )}
    </div>
  );
};
