import { useCallback, useLayoutEffect, useRef, useState } from 'react';

const ROUNDING_PIXELS = 1;

export function useScrollEdges() {
  const scrollReference = useRef<HTMLDivElement>(null);
  const [hasMoreBefore, setHasMoreBefore] = useState(false);
  const [hasMoreAfter, setHasMoreAfter] = useState(false);
  const updateEdges = useCallback(() => {
    const scroller = scrollReference.current;
    if (!scroller) return;
    const hiddenAfter = scroller.scrollWidth - scroller.clientWidth - scroller.scrollLeft;
    setHasMoreBefore(scroller.scrollLeft > ROUNDING_PIXELS);
    setHasMoreAfter(hiddenAfter > ROUNDING_PIXELS);
  }, []);
  useLayoutEffect(() => {
    const scroller = scrollReference.current;
    if (!scroller) return;
    updateEdges();
    const observer = new ResizeObserver(updateEdges);
    observer.observe(scroller);
    for (const child of scroller.children) observer.observe(child);
    return () => observer.disconnect();
  }, [updateEdges]);
  const scrollSideways = (direction: -1 | 1) => {
    const scroller = scrollReference.current;
    scroller?.scrollBy({ left: (direction * scroller.clientWidth) / 2 });
  };
  return { scrollReference, hasMoreBefore, hasMoreAfter, updateEdges, scrollSideways };
}
