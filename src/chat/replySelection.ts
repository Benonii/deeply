import { clampQuoteText } from './chatQuotes';

import type { CSSProperties } from 'react';
import type { CardPlacement, ReplySelection } from '../types';

const QUOTED_HIGHLIGHT_NAME = 'quote-reply';
const CARD_GAP = 8;
const VIEWPORT_MARGIN = 12;
const DOCKED_QUERY = '(pointer: coarse), (max-width: 600px)';

function readMessageId(node: Node | null): string | null {
  const selectedElement = node instanceof Element ? node : node?.parentElement;
  return selectedElement?.closest('[data-message-id]')?.getAttribute('data-message-id') ?? null;
}

export function readReplySelection(): ReplySelection | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
  const text = clampQuoteText(selection.toString());
  const messageId = readMessageId(selection.anchorNode);
  if (!text || !messageId) return null;
  return { text, messageId, range: selection.getRangeAt(0).cloneRange() };
}

export function highlightQuotedRange(range: Range | null) {
  if (typeof CSS === 'undefined' || !('highlights' in CSS)) return;
  if (range) CSS.highlights.set(QUOTED_HIGHLIGHT_NAME, new Highlight(range));
  else CSS.highlights.delete(QUOTED_HIGHLIGHT_NAME);
}

export function isCardDocked(): boolean {
  return window.matchMedia(DOCKED_QUERY).matches;
}

function clamp(position: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(position, minimum), Math.max(minimum, maximum));
}

function placeDockedCard(card: HTMLElement): CardPlacement | null {
  const composer = card.closest('.chat')?.querySelector('.chat-composer');
  if (!composer) return null;
  const { left, width } = composer.getBoundingClientRect();
  return { top: 0, left, width };
}

export function placeCard(range: Range, card: HTMLElement, isDocked: boolean): CardPlacement | null {
  if (isDocked) return placeDockedCard(card);
  const anchor = range.getBoundingClientRect();
  const { width, height } = card.getBoundingClientRect();
  const left = clamp(
    anchor.left + anchor.width / 2 - width / 2,
    VIEWPORT_MARGIN,
    window.innerWidth - width - VIEWPORT_MARGIN
  );
  const below = anchor.bottom + CARD_GAP;
  const above = anchor.top - CARD_GAP - height;
  const top = above >= VIEWPORT_MARGIN ? above : below;
  return { top: clamp(top, VIEWPORT_MARGIN, window.innerHeight - height - VIEWPORT_MARGIN), left };
}

export function readCardStyle({ top, left, width }: CardPlacement, isDocked: boolean): CSSProperties {
  if (isDocked) return { left: `${left}px`, width: `${width}px` };
  return { top: `${top}px`, left: `${left}px` };
}
