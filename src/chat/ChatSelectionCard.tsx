import { useRef } from 'react';

import { GlassLayer } from '../engine/GlassLayer';
import { QuoteReplyForm } from './QuoteReplyForm';
import { QuoteSimplify } from './QuoteSimplify';
import { readCardStyle } from './replySelection';
import { useCardPlacement, useDismissCard } from './selectionHooks';

import type { CSSProperties } from 'react';
import type { SelectionCard, SelectionCardMode } from '../types';

interface ChatSelectionCardProps {
  card: SelectionCard;
  onClose: () => void;
  onModeChange: (mode: SelectionCardMode) => void;
}

export const ChatSelectionCard = ({ card, onClose, onModeChange }: ChatSelectionCardProps) => {
  const cardReference = useRef<HTMLDivElement>(null);
  const { placement, isDocked } = useCardPlacement(card.selection.range, cardReference);
  useDismissCard(cardReference, onClose);
  const style: CSSProperties | undefined = placement ? readCardStyle(placement, isDocked) : undefined;
  return (
    <div
      ref={cardReference}
      className={`chat-selection-card glass-surface${isDocked ? ' is-docked' : ''}${placement || isDocked ? ' is-placed' : ''}`}
      style={style}
      role="dialog"
      aria-label={card.mode === 'reply' ? 'Reply to the selected text' : 'Simplify the selected text'}
    >
      <GlassLayer />
      {card.mode === 'reply' ? (
        <QuoteReplyForm selection={card.selection} onDone={onClose} />
      ) : (
        <QuoteSimplify selection={card.selection} onReply={() => onModeChange('reply')} onClose={onClose} />
      )}
    </div>
  );
};
