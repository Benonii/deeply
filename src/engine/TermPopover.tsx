import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type React from 'react';

import { GlassLayer } from './GlassLayer';
import { placeTermPopover, readVisibleBounds } from './termPopoverPlacement';

import type { TermPopoverPlacement } from '../types';

const CLOSE_DELAY_MILLISECONDS = 220;

const supportsTopLayer = () => typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype;

interface TermPopoverProps {
  label: string;
  name: string;
  definition: string;
  children?: React.ReactNode;
}

export const TermPopover = ({ label, name, definition, children }: TermPopoverProps) => {
  const popoverID = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [placement, setPlacement] = useState<TermPopoverPlacement | null>(null);
  const wrapperReference = useRef<HTMLSpanElement>(null);
  const buttonReference = useRef<HTMLButtonElement>(null);
  const popoverReference = useRef<HTMLSpanElement>(null);
  const closeTimerReference = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPointerTypeReference = useRef('');

  const cancelClose = useCallback(() => {
    if (closeTimerReference.current) clearTimeout(closeTimerReference.current);
    closeTimerReference.current = null;
  }, []);

  const open = () => {
    cancelClose();
    setIsOpen(true);
  };

  const close = useCallback(() => {
    cancelClose();
    setIsOpen(false);
    setPlacement(null);
  }, [cancelClose]);

  const scheduleClose = () => {
    cancelClose();
    closeTimerReference.current = setTimeout(close, CLOSE_DELAY_MILLISECONDS);
  };

  const placePopover = useCallback(() => {
    const button = buttonReference.current;
    const popover = popoverReference.current;
    if (!button || !popover) return;
    const bounds = readVisibleBounds(button);
    popover.style.maxWidth = `min(300px, ${Math.max(0, bounds.right - bounds.left)}px)`;
    const box = button.getBoundingClientRect();
    const firstLine = button.getClientRects()[0] ?? box;
    setPlacement(
      placeTermPopover({
        anchor: { top: box.top, bottom: box.bottom, left: firstLine.left },
        popoverSize: { width: popover.offsetWidth, height: popover.offsetHeight },
        bounds,
        viewport: { width: window.innerWidth, height: window.innerHeight }
      })
    );
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    const popover = popoverReference.current;
    if (popover && supportsTopLayer() && !popover.matches(':popover-open')) popover.showPopover();
    placePopover();
    window.addEventListener('scroll', placePopover, { capture: true, passive: true });
    window.addEventListener('resize', placePopover);
    return () => {
      window.removeEventListener('scroll', placePopover, { capture: true });
      window.removeEventListener('resize', placePopover);
    };
  }, [isOpen, placePopover]);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!wrapperReference.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('pointerdown', closeOnOutside);
    return () => document.removeEventListener('pointerdown', closeOnOutside);
  }, [isOpen, close]);

  useEffect(() => cancelClose, [cancelClose]);

  const isMouse = (event: React.PointerEvent) => event.pointerType === 'mouse';

  return (
    <span
      className="term-ref"
      ref={wrapperReference}
      onPointerEnter={(event) => isMouse(event) && open()}
      onPointerLeave={(event) => isMouse(event) && scheduleClose()}
      onBlur={(event) => {
        if (!wrapperReference.current?.contains(event.relatedTarget as Node | null)) scheduleClose();
      }}
      onFocus={cancelClose}
    >
      <button
        type="button"
        ref={buttonReference}
        className="term-ref-word"
        aria-expanded={isOpen}
        aria-controls={isOpen ? popoverID : undefined}
        onPointerDown={(event) => {
          lastPointerTypeReference.current = event.pointerType;
        }}
        onClick={() => {
          const isMouseClick = lastPointerTypeReference.current === 'mouse';
          lastPointerTypeReference.current = '';
          if (isMouseClick || !isOpen) open();
          else close();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') close();
        }}
      >
        {label}
      </button>
      {isOpen && (
        <span
          className="term-ref-pop glass-surface"
          id={popoverID}
          ref={popoverReference}
          popover={supportsTopLayer() ? 'manual' : undefined}
          data-side={placement?.side ?? 'below'}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return;
            close();
            buttonReference.current?.focus();
          }}
          style={{
            top: placement?.top ?? 0,
            left: placement?.left ?? 0,
            visibility: placement ? undefined : 'hidden'
          }}
        >
          <GlassLayer />
          <span className="term-ref-name">{name}</span>
          <span className="term-ref-def">{definition}</span>
          {children}
        </span>
      )}
    </span>
  );
};
