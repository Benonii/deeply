import { useEffect, useState } from 'react';

import type { RefObject } from 'react';
import type { AskSelection } from '../types';

const MAXIMUM_QUOTE_LENGTH = 1200;
const SKIP_SELECTION_INSIDE = 'pre, textarea, input, .copyable-bar, .simp-menu';

function readProseSelection(prose: HTMLElement | null): AskSelection | null {
  if (!prose) return null;
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
  const quote = selection.toString().replace(/\s+/g, ' ').trim();
  if (quote.length === 0) return null;
  const range = selection.getRangeAt(0);
  const container = range.commonAncestorContainer;
  const selectedElement = container instanceof Element ? container : container.parentElement;
  if (!selectedElement || !prose.contains(selectedElement) || selectedElement.closest(SKIP_SELECTION_INSIDE))
    return null;
  const box = range.getBoundingClientRect();
  if (box.width === 0 && box.height === 0) return null;
  return {
    quote: quote.slice(0, MAXIMUM_QUOTE_LENGTH),
    sectionId: selectedElement.closest('section.section')?.id ?? '',
    top: box.top,
    left: box.left + box.width / 2
  };
}

export function useProseSelection(proseReference: RefObject<HTMLElement | null>): AskSelection | null {
  const [selection, setSelection] = useState<AskSelection | null>(null);
  useEffect(() => {
    const read = () => setSelection(readProseSelection(proseReference.current));
    document.addEventListener('selectionchange', read);
    window.addEventListener('scroll', read, { passive: true });
    window.addEventListener('resize', read);
    return () => {
      document.removeEventListener('selectionchange', read);
      window.removeEventListener('scroll', read);
      window.removeEventListener('resize', read);
    };
  }, [proseReference]);
  return selection;
}

export function formatWait(milliseconds: number): string {
  const minutes = Math.ceil(milliseconds / 60000);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.ceil(minutes / 60);
  return hours === 1 ? 'an hour' : `${hours} hours`;
}
