import { useCallback, useState } from 'react';

import { ChatSelectionCard } from './ChatSelectionCard';
import { ChatSelectionToolbar } from './ChatSelectionToolbar';
import { highlightQuotedRange } from './replySelection';

import type { SelectionCard, SelectionCardMode } from '../types';

export const ChatSelection = () => {
  const [card, setCard] = useState<SelectionCard | null>(null);
  const openCard = useCallback((next: SelectionCard) => {
    highlightQuotedRange(next.selection.range);
    window.getSelection()?.removeAllRanges();
    setCard(next);
  }, []);
  const closeCard = useCallback(() => {
    highlightQuotedRange(null);
    setCard(null);
  }, []);
  const changeMode = useCallback(
    (mode: SelectionCardMode) => setCard((current) => (current ? { ...current, mode } : current)),
    []
  );
  return (
    <>
      <ChatSelectionToolbar onOpen={openCard} />
      {card && <ChatSelectionCard card={card} onClose={closeCard} onModeChange={changeMode} />}
    </>
  );
};
