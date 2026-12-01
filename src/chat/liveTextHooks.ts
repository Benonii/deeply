import { useRef, useState } from 'react';
import { useAui } from '@assistant-ui/react';

import { followCaret, placeLiveText, relocateLiveRange } from './voiceText';

import type { RefObject } from 'react';
import type { LiveTextAnchor, LiveTextRange, LiveTranscriptParts, TextSelection } from '../types';

function readSelection(textarea: HTMLTextAreaElement | null, composerText: string): TextSelection {
  if (!textarea) return { text: composerText, start: composerText.length, end: composerText.length };
  return { text: textarea.value, start: textarea.selectionStart, end: textarea.selectionEnd };
}

function readAnchorRange(anchor: LiveTextAnchor, text: string): LiveTextRange {
  if (anchor.hasPlaced) return relocateLiveRange(text, anchor.range, anchor.placedSegment);
  return { start: Math.min(anchor.range.start, text.length), end: Math.min(anchor.range.end, text.length) };
}

export function useLiveComposerText(inputReference: RefObject<HTMLTextAreaElement | null>) {
  const aui = useAui();
  const anchorReference = useRef<LiveTextAnchor | null>(null);
  const [pendingRange, setPendingRange] = useState<LiveTextRange | null>(null);

  const moveCaret = (caret: number, shouldFocus: boolean) => {
    const textarea = inputReference.current;
    if (!textarea || (!shouldFocus && document.activeElement !== textarea)) return;
    requestAnimationFrame(() => {
      if (shouldFocus) textarea.focus();
      textarea.setSelectionRange(caret, caret);
    });
  };

  const begin = () => {
    const selection = readSelection(inputReference.current, aui.composer.getState().text);
    anchorReference.current = {
      range: { start: selection.start, end: selection.end },
      placedSegment: '',
      hasPlaced: false
    };
  };

  const place = (parts: LiveTranscriptParts) => {
    const anchor = anchorReference.current;
    if (!anchor) return null;
    const text = aui.composer.getState().text;
    const previousRange = readAnchorRange(anchor, text);
    const placement = placeLiveText(text, previousRange, parts);
    const placedSegment = placement.text.slice(placement.range.start, placement.range.end);
    anchorReference.current = { range: placement.range, placedSegment, hasPlaced: true };
    aui.composer.setText(placement.text);
    return { placement, previousRange };
  };

  const show = (parts: LiveTranscriptParts) => {
    const caret = inputReference.current?.selectionEnd ?? 0;
    const placed = place(parts);
    if (!placed) return;
    setPendingRange(parts.pendingLength > 0 ? placed.placement.pendingRange : null);
    moveCaret(followCaret(caret, placed.previousRange, placed.placement), false);
  };

  const release = () => {
    anchorReference.current = null;
    setPendingRange(null);
  };

  const settle = (transcript: string) => {
    if (!anchorReference.current?.hasPlaced && transcript.trim().length === 0) return release();
    const placed = place({ text: transcript, pendingLength: 0 });
    release();
    if (placed) moveCaret(placed.placement.pendingRange.end, true);
  };

  const discard = (keptParts: LiveTranscriptParts) => {
    if (anchorReference.current?.hasPlaced) return settle(keptParts.text);
    release();
  };

  return { pendingRange, begin, show, settle, discard, release };
}
