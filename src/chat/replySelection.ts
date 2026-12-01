import { isTouchLayout } from '../lib/selectionScope';
import { clampQuoteText } from './chatQuotes';

import type { CSSProperties } from 'react';
import type { CardPlacement, ReplySelection } from '../types';

const QUOTED_HIGHLIGHT_NAME = 'quote-reply';
const CARD_GAP = 8;
const VIEWPORT_MARGIN = 12;
const MESSAGE_SELECTOR = '[data-message-id]';
const UNQUOTABLE_SELECTOR = '[data-aui-quote-selectable="false"]';

function readElement(node: Node | null): Element | null {
  return node instanceof Element ? node : (node?.parentElement ?? null);
}

function readQuotableMessage(node: Node | null): Element | null {
  const selectedElement = readElement(node);
  if (!selectedElement || selectedElement.closest(UNQUOTABLE_SELECTOR)) return null;
  return selectedElement.closest(MESSAGE_SELECTOR);
}

function readRangeInside(message: Element, range: Range): Range | null {
  if (message.contains(range.endContainer)) return range;
  if (range.endOffset !== 0 || !message.contains(range.startContainer)) return null;
  const trimmed = range.cloneRange();
  trimmed.setEndAfter(message.lastChild ?? message);
  return trimmed;
}

export function readReplySelection(): ReplySelection | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  const message = readQuotableMessage(range.startContainer);
  const quotedRange = message ? readRangeInside(message, range) : null;
  if (!message || !quotedRange || readQuotableMessage(quotedRange.endContainer) !== message) return null;
  const text = clampQuoteText(quotedRange.toString());
  const messageId = message.getAttribute('data-message-id');
  if (!text || !messageId) return null;
  return { text, messageId, range: quotedRange.cloneRange() };
}

export function highlightQuotedRange(range: Range | null) {
  if (typeof CSS === 'undefined' || !('highlights' in CSS)) return;
  if (range) CSS.highlights.set(QUOTED_HIGHLIGHT_NAME, new Highlight(range));
  else CSS.highlights.delete(QUOTED_HIGHLIGHT_NAME);
}

export function isCardDocked(): boolean {
  return isTouchLayout();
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

export function placeToolbar(range: Range, toolbar: HTMLElement, isDocked: boolean): CardPlacement | null {
  if (isDocked) return { top: 0, left: 0 };
  const anchor = range.getBoundingClientRect();
  if (anchor.bottom < 0 || anchor.top > window.innerHeight) return null;
  return placeCard(range, toolbar, false);
}

export function readCardStyle({ top, left, width }: CardPlacement, isDocked: boolean): CSSProperties {
  if (isDocked) return { left: `${left}px`, width: `${width}px` };
  return { top: `${top}px`, left: `${left}px` };
}
