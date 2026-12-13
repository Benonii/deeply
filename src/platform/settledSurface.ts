import { useEffect, useRef } from 'react';

const SETTLE_MILLISECONDS = 200;

export function useSettledSurface() {
  const surfaceReference = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const surface = surfaceReference.current;
    const frame = surface?.parentElement;
    if (!surface || !frame) return;
    let settledWidth = 0;
    let settledHeight = 0;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    const settle = (width: number, height: number) => {
      settledWidth = width;
      settledHeight = height;
      surface.style.width = `${width}px`;
      surface.style.height = `${height}px`;
      surface.style.transform = '';
    };
    const observer = new ResizeObserver(([entry]) => {
      const size = entry?.borderBoxSize[0];
      if (!size) return;
      const { inlineSize: width, blockSize: height } = size;
      clearTimeout(settleTimer);
      if (settledWidth === 0 || settledHeight === 0) {
        settle(width, height);
        return;
      }
      surface.style.transform = `scale(${width / settledWidth}, ${height / settledHeight})`;
      settleTimer = setTimeout(() => settle(width, height), SETTLE_MILLISECONDS);
    });
    observer.observe(frame);
    return () => {
      observer.disconnect();
      clearTimeout(settleTimer);
    };
  }, []);
  return surfaceReference;
}
