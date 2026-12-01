import { SelectionToolbarPrimitive } from '@assistant-ui/react';

import { PaneIcon } from './PaneIcon';
import { readReplySelection } from './replySelection';

import type { PointerEvent } from 'react';
import type { ReplySelection, SelectionCard, SelectionCardMode } from '../types';

interface ChatSelectionToolbarProps {
  onOpen: (card: SelectionCard) => void;
  onGoDeeper: ((selection: ReplySelection) => void) | null;
}

export const ChatSelectionToolbar = ({ onOpen, onGoDeeper }: ChatSelectionToolbarProps) => {
  const open = (mode: SelectionCardMode) => (event: PointerEvent) => {
    event.preventDefault();
    const selection = readReplySelection();
    if (selection) onOpen({ selection, mode });
  };
  const goDeeper = (event: PointerEvent) => {
    event.preventDefault();
    const selection = readReplySelection();
    if (selection) onGoDeeper?.(selection);
  };
  return (
    <SelectionToolbarPrimitive.Root className="chat-selection-toolbar" role="toolbar" aria-label="Selected text">
      <button type="button" className="chat-selection-action" onPointerDown={open('reply')}>
        <PaneIcon name="reply" />
        <span>Reply</span>
      </button>
      <span className="chat-selection-divider" aria-hidden />
      <button type="button" className="chat-selection-action" onPointerDown={open('simplify')}>
        <PaneIcon name="simplify" />
        <span>Simplify</span>
      </button>
      {onGoDeeper && (
        <>
          <span className="chat-selection-divider" aria-hidden />
          <button type="button" className="chat-selection-action" onPointerDown={goDeeper}>
            <PaneIcon name="deeper" />
            <span>Go deeper</span>
          </button>
        </>
      )}
    </SelectionToolbarPrimitive.Root>
  );
};
