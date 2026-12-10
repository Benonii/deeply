import { useEffect } from 'react';

const KEYBOARD_MIN_HEIGHT = 120;

const fullHeightByWidth = new Map<number, number>();

function readFullHeight(visibleViewport: VisualViewport): number {
  const width = Math.round(visibleViewport.width);
  const fullHeight = Math.max(
    fullHeightByWidth.get(width) ?? 0,
    document.documentElement.clientHeight,
    visibleViewport.height
  );
  fullHeightByWidth.set(width, fullHeight);
  return fullHeight;
}

function syncVisibleViewport() {
  const visibleViewport = window.visualViewport;
  if (visibleViewport === null) return;
  const root = document.documentElement;
  const isKeyboardOpen = readFullHeight(visibleViewport) - visibleViewport.height > KEYBOARD_MIN_HEIGHT;
  if (!isKeyboardOpen) {
    delete root.dataset.keyboard;
    root.style.removeProperty('--visible-height');
    root.style.removeProperty('--visible-top');
    return;
  }
  root.dataset.keyboard = 'open';
  root.style.setProperty('--visible-height', `${visibleViewport.height}px`);
  root.style.setProperty('--visible-top', `${visibleViewport.offsetTop}px`);
}

export function useKeyboardViewport() {
  useEffect(() => {
    const visibleViewport = window.visualViewport;
    if (visibleViewport === null) return;
    syncVisibleViewport();
    visibleViewport.addEventListener('resize', syncVisibleViewport);
    visibleViewport.addEventListener('scroll', syncVisibleViewport);
    return () => {
      visibleViewport.removeEventListener('resize', syncVisibleViewport);
      visibleViewport.removeEventListener('scroll', syncVisibleViewport);
      delete document.documentElement.dataset.keyboard;
    };
  }, []);
}
