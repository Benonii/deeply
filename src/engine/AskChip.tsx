import { CornerDownRight, MessageCircleQuestion } from 'lucide-react';
import { isTouchLayout } from '../lib/selectionScope';
import { GlassLayer } from './GlassLayer';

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
      className={`ask-chips glass-surface${isBelow ? ' is-below' : ''}`}
      role="toolbar"
      aria-label="Selected text"
      style={{ top: `${readChipTop(selection, isBelow)}px`, left: `${selection.left}px` }}
      onMouseDown={keepSelection}
    >
      <GlassLayer />
      <button type="button" className="ask-chip" onClick={onOpen}>
        <MessageCircleQuestion size={14} aria-hidden />
        <span>Ask in chat</span>
      </button>
      {onGoDeeper && (
        <button type="button" className="ask-chip is-secondary" onClick={onGoDeeper}>
          <CornerDownRight size={14} aria-hidden />
          <span>Go deeper</span>
        </button>
      )}
    </div>
  );
};
