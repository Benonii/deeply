import type { PointerEvent } from 'react';
import type { AskSelection } from '../types';

interface AskChipProps {
  selection: AskSelection;
  onOpen: () => void;
  onGoDeeper: (() => void) | null;
}

const CHIP_OFFSET = 10;

function pressWithoutLosingSelection(action: () => void) {
  return (event: PointerEvent) => {
    event.preventDefault();
    action();
  };
}

export const AskChip = ({ selection, onOpen, onGoDeeper }: AskChipProps) => (
  <div
    className="ask-chips"
    style={{ top: `${Math.max(CHIP_OFFSET, selection.top - CHIP_OFFSET)}px`, left: `${selection.left}px` }}
  >
    <button type="button" className="ask-chip" onPointerDown={pressWithoutLosingSelection(onOpen)}>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M9.5 9a2.5 2.5 0 1 1 3.6 2.3c-.7.4-1.1 1-1.1 1.8v.4" />
        <path d="M12 17.4h.01" />
        <path d="M4 5.5h16v11H13l-4.5 3.5v-3.5H4z" />
      </svg>
      <span>Ask in chat</span>
    </button>
    {onGoDeeper && (
      <button type="button" className="ask-chip is-secondary" onPointerDown={pressWithoutLosingSelection(onGoDeeper)}>
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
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
