import { useEffect, useLayoutEffect, useState } from 'react';

import { isCardDocked, placeCard } from './replySelection';

import type { RefObject } from 'react';
import type { CardPlacement } from '../types';

const DOCK_HEIGHT_PROPERTY = '--chat-dock-height';

const DOCK_CENTER_PROPERTY = '--chat-dock-center';
const DOCK_CENTER_SETTLE_MILLISECONDS = 150;

export function useCardPlacement(
  range: Range,
  cardReference: RefObject<HTMLElement | null>,
  placeElement: typeof placeCard = placeCard
) {
  const [placement, setPlacement] = useState<CardPlacement | null>(null);
  const [isDocked, setIsDocked] = useState(isCardDocked);
  useLayoutEffect(() => {
    let frame = 0;
    const place = () => {
      frame = 0;
      const card = cardReference.current;
      const isDockedNow = isCardDocked();
      setIsDocked(isDockedNow);
      if (card) setPlacement(placeElement(range, card, isDockedNow));
    };
    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(place);
    };
    place();
    const observer = new ResizeObserver(schedule);
    if (cardReference.current) observer.observe(cardReference.current);
    document.addEventListener('scroll', schedule, { capture: true, passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('scroll', schedule, { capture: true });
      window.removeEventListener('resize', schedule);
    };
  }, [range, cardReference, placeElement]);
  return { placement, isDocked };
}

export function useDismissCard(cardReference: RefObject<HTMLElement | null>, onClose: () => void) {
  useEffect(() => {
    const openedAt = performance.now();
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.timeStamp < openedAt || cardReference.current?.contains(event.target as Node)) return;
      onClose();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [cardReference, onClose]);
}

export function useDockHeight(dockReference: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const dock = dockReference.current;
    if (!dock) return;
    const { style } = document.documentElement;
    let writtenHeight = '';
    let centerTimer: ReturnType<typeof setTimeout> | undefined;
    const writeCenter = () => {
      const box = dock.getBoundingClientRect();
      style.setProperty(DOCK_CENTER_PROPERTY, `${box.left + box.width / 2}px`);
    };
    const measure = ([entry]: ResizeObserverEntry[]) => {
      const height = `${entry?.borderBoxSize[0]?.blockSize ?? dock.offsetHeight}px`;
      if (height !== writtenHeight) {
        writtenHeight = height;
        style.setProperty(DOCK_HEIGHT_PROPERTY, height);
      }
      clearTimeout(centerTimer);
      centerTimer = setTimeout(writeCenter, DOCK_CENTER_SETTLE_MILLISECONDS);
    };
    writeCenter();
    const observer = new ResizeObserver(measure);
    observer.observe(dock);
    return () => {
      observer.disconnect();
      clearTimeout(centerTimer);
      style.removeProperty(DOCK_HEIGHT_PROPERTY);
      style.removeProperty(DOCK_CENTER_PROPERTY);
    };
  }, [dockReference]);
}
