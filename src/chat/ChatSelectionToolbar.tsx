import { GlassLayer } from '../engine/GlassLayer';
import { PaneIcon } from './PaneIcon';
import { placeToolbar } from './replySelection';
import { useCardPlacement } from './selectionHooks';

import type { MouseEvent, RefObject } from 'react';
import type { ReplySelection, SelectionCard } from '../types';

interface ChatSelectionToolbarProps {
  selection: ReplySelection;
  toolbarReference: RefObject<HTMLDivElement | null>;
  onOpen: (card: SelectionCard) => void;
  onGoDeeper: ((selection: ReplySelection) => void) | null;
}

const keepSelection = (event: MouseEvent) => event.preventDefault();

function readToolbarClass(isDocked: boolean, isPlaced: boolean): string {
  return `chat-selection-toolbar glass-surface${isDocked ? ' is-docked' : ''}${isPlaced ? ' is-placed' : ''}`;
}

export const ChatSelectionToolbar = ({
  selection,
  toolbarReference,
  onOpen,
  onGoDeeper
}: ChatSelectionToolbarProps) => {
  const { placement, isDocked } = useCardPlacement(selection.range, toolbarReference, placeToolbar);
  const style = placement && !isDocked ? { top: `${placement.top}px`, left: `${placement.left}px` } : undefined;
  return (
    <div
      ref={toolbarReference}
      className={readToolbarClass(isDocked, placement !== null)}
      style={style}
      role="toolbar"
      aria-label="Selected text"
      onMouseDown={keepSelection}
    >
      <GlassLayer />
      <button type="button" className="chat-selection-action" onClick={() => onOpen({ selection, mode: 'reply' })}>
        <PaneIcon name="reply" />
        <span>Reply</span>
      </button>
      <span className="chat-selection-divider" aria-hidden />
      <button type="button" className="chat-selection-action" onClick={() => onOpen({ selection, mode: 'simplify' })}>
        <PaneIcon name="simplify" />
        <span>Simplify</span>
      </button>
      {onGoDeeper && (
        <>
          <span className="chat-selection-divider" aria-hidden />
          <button type="button" className="chat-selection-action" onClick={() => onGoDeeper(selection)}>
            <PaneIcon name="deeper" />
            <span>Go deeper</span>
          </button>
        </>
      )}
    </div>
  );
};
