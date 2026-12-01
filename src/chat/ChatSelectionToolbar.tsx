import { SelectionToolbarPrimitive } from '@assistant-ui/react';

import { PaneIcon } from './PaneIcon';
import { readReplySelection } from './replySelection';

import type { PointerEvent } from 'react';
import type { SelectionCard, SelectionCardMode } from '../types';

interface ChatSelectionToolbarProps {
  onOpen: (card: SelectionCard) => void;
}

export const ChatSelectionToolbar = ({ onOpen }: ChatSelectionToolbarProps) => {
  const open = (mode: SelectionCardMode) => (event: PointerEvent) => {
    event.preventDefault();
    const selection = readReplySelection();
    if (selection) onOpen({ selection, mode });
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
    </SelectionToolbarPrimitive.Root>
  );
};
