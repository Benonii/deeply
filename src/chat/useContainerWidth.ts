import { useLayoutEffect, useRef, useState } from 'react';

export function useContainerWidth<Container extends HTMLElement = HTMLDivElement>() {
  const containerReference = useRef<Container>(null);
  const [containerWidth, setContainerWidth] = useState<number | null>(null);
  useLayoutEffect(() => {
    const container = containerReference.current;
    if (!container) return;
    setContainerWidth(container.clientWidth);
    const observer = new ResizeObserver(([entry]) => setContainerWidth(entry?.contentRect.width ?? null));
    observer.observe(container);
    return () => observer.disconnect();
  }, []);
  return { containerReference, containerWidth };
}

export function useIsContainerNarrower<Container extends HTMLElement = HTMLDivElement>(narrowWidth: number) {
  const containerReference = useRef<Container>(null);
  const [isNarrow, setIsNarrow] = useState(false);
  useLayoutEffect(() => {
    const container = containerReference.current;
    if (!container) return;
    setIsNarrow(container.clientWidth < narrowWidth);
    const observer = new ResizeObserver(([entry]) =>
      setIsNarrow((entry?.contentRect.width ?? narrowWidth) < narrowWidth)
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, [narrowWidth]);
  return { containerReference, isNarrow };
}
