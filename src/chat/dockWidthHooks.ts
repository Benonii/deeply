import { useRef, useState } from 'react';

import { readBrowserValue, removeBrowserValue, saveBrowserValue } from '../lib/browserStorage';
import { DOCK_KEYBOARD_STEP, DOCK_WIDTH_KEY, clampDockWidth, readStoredDockWidth } from './dockWidth';

import type { KeyboardEvent, PointerEvent, RefObject } from 'react';

const DOCK_WIDTH_PROPERTY = '--chat-dock-chosen-width';

interface SplitEdges {
  left: number;
  right: number;
}

function readSplitEdges(shell: HTMLElement): SplitEdges | null {
  const pane = shell.querySelector('.cpane-split');
  const chat = shell.querySelector('.chat-main');
  if (pane === null || chat === null) return null;
  return { left: pane.getBoundingClientRect().left, right: chat.getBoundingClientRect().right };
}

function readInitialWidth(): number | null {
  if (typeof window === 'undefined') return null;
  return readStoredDockWidth(readBrowserValue(DOCK_WIDTH_KEY));
}

interface DockDrag {
  edges: SplitEdges;
  sideWidth: number;
  grabOffset: number;
  width: number;
  frameRequest: number;
}

export function useDockWidth(shellReference: RefObject<HTMLDivElement | null>) {
  const [dockWidth, setDockWidth] = useState<number | null>(readInitialWidth);
  const dragReference = useRef<DockDrag | null>(null);

  const saveWidth = (width: number | null) => {
    setDockWidth(width);
    if (width === null) removeBrowserValue(DOCK_WIDTH_KEY);
    else saveBrowserValue(DOCK_WIDTH_KEY, String(width));
  };

  const applyWidth = (width: number) => shellReference.current?.style.setProperty(DOCK_WIDTH_PROPERTY, `${width}px`);

  const onPointerDown = (event: PointerEvent<HTMLHRElement>) => {
    const shell = shellReference.current;
    const edges = shell ? readSplitEdges(shell) : null;
    if (!shell || !edges || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const chatLeft = shell.querySelector('.chat-main')?.getBoundingClientRect().left ?? event.clientX;
    dragReference.current = {
      edges,
      sideWidth: shell.querySelector('.chat-side')?.getBoundingClientRect().width ?? 0,
      grabOffset: event.clientX - chatLeft,
      width: edges.right - chatLeft,
      frameRequest: 0
    };
    shell.classList.add('is-dock-resizing');
  };

  const onPointerMove = (event: PointerEvent<HTMLHRElement>) => {
    const drag = dragReference.current;
    if (!drag) return;
    const requestedWidth = drag.edges.right - (event.clientX - drag.grabOffset);
    drag.width = clampDockWidth(requestedWidth, drag.edges.right - drag.edges.left);
    if (drag.frameRequest !== 0) return;
    drag.frameRequest = requestAnimationFrame(() => {
      drag.frameRequest = 0;
      const shell = shellReference.current;
      if (shell) shell.style.gridTemplateColumns = `${drag.sideWidth}px minmax(0, 1fr) ${drag.width}px`;
    });
  };

  const endDrag = () => {
    const drag = dragReference.current;
    if (!drag) return;
    dragReference.current = null;
    cancelAnimationFrame(drag.frameRequest);
    shellReference.current?.style.removeProperty('grid-template-columns');
    applyWidth(drag.width);
    shellReference.current?.classList.remove('is-dock-resizing');
    saveWidth(drag.width);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLHRElement>) => {
    const direction = event.key === 'ArrowLeft' ? 1 : event.key === 'ArrowRight' ? -1 : 0;
    const shell = shellReference.current;
    const edges = shell ? readSplitEdges(shell) : null;
    const chatWidth = shell?.querySelector('.chat-main')?.getBoundingClientRect().width;
    if (direction === 0 || !edges || chatWidth === undefined) return;
    event.preventDefault();
    const width = clampDockWidth(chatWidth + direction * DOCK_KEYBOARD_STEP, edges.right - edges.left);
    applyWidth(width);
    saveWidth(width);
  };

  const onDoubleClick = () => {
    shellReference.current?.style.removeProperty(DOCK_WIDTH_PROPERTY);
    saveWidth(null);
  };

  return {
    dockWidth,
    resizerHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
      onKeyDown,
      onDoubleClick
    }
  };
}
