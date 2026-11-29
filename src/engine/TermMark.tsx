import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type React from 'react';
import { Link } from '@farm.js/core/client';

import { useLesson } from './lesson';

const VIEWPORT_MARGIN = 12;

interface HorizontalBounds {
  left: number;
  right: number;
}

function readVisibleBounds(anchorElement: HTMLElement): HorizontalBounds {
  const bounds = { left: 0, right: window.innerWidth };
  for (let ancestor = anchorElement.parentElement; ancestor; ancestor = ancestor.parentElement) {
    const style = getComputedStyle(ancestor);
    if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
    const rectangle = ancestor.getBoundingClientRect();
    bounds.left = Math.max(bounds.left, rectangle.left);
    bounds.right = Math.min(bounds.right, rectangle.right);
  }
  return { left: bounds.left + VIEWPORT_MARGIN, right: bounds.right - VIEWPORT_MARGIN };
}

interface TermMarkProps {
  termId: string;
  display: string;
}

export const TermMark = ({ termId, display }: TermMarkProps) => {
  const lesson = useLesson();
  const popoverID = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [placement, setPlacement] = useState({ shiftLeft: 0, maximumWidth: 0 });
  const wrapperReference = useRef<HTMLSpanElement>(null);
  const popoverReference = useRef<HTMLSpanElement>(null);
  const term = lesson.terms.get(termId);

  useLayoutEffect(() => {
    if (!isOpen || !wrapperReference.current || !popoverReference.current) return;
    const anchor = wrapperReference.current.getBoundingClientRect();
    const bounds = readVisibleBounds(wrapperReference.current);
    const maximumWidth = Math.max(0, bounds.right - bounds.left);
    const popoverWidth = Math.min(popoverReference.current.offsetWidth, maximumWidth);
    const overflowRight = anchor.left + popoverWidth - bounds.right;
    const shiftLeft = overflowRight > 0 ? -Math.min(overflowRight, anchor.left - bounds.left) : 0;
    setPlacement({ shiftLeft, maximumWidth });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutside = (event: MouseEvent | TouchEvent) => {
      if (!wrapperReference.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutside);
    return () => document.removeEventListener('pointerdown', closeOnOutside);
  }, [isOpen]);

  if (!term) return <>{display}</>;

  const label = display === termId ? term.term : display;

  const hover = (next: boolean) => (event: React.PointerEvent) => {
    if (event.pointerType === 'mouse') setIsOpen(next);
  };

  return (
    <span className="term-ref" ref={wrapperReference} onPointerEnter={hover(true)} onPointerLeave={hover(false)}>
      <button
        type="button"
        className="term-ref-word"
        aria-expanded={isOpen}
        aria-controls={isOpen ? popoverID : undefined}
        onClick={() => setIsOpen(!isOpen)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setIsOpen(false);
        }}
      >
        {label}
      </button>
      {isOpen && (
        <span
          className="term-ref-pop"
          id={popoverID}
          ref={popoverReference}
          style={{
            left: placement.shiftLeft,
            maxWidth: placement.maximumWidth > 0 ? `min(300px, ${placement.maximumWidth}px)` : undefined
          }}
        >
          <span className="term-ref-name">{term.term}</span>
          <span className="term-ref-def">{term.definition}</span>
          {term.moduleId !== lesson.moduleId && (
            <Link className="term-ref-back" href={`${lesson.basePath}/m/${term.moduleId}`}>
              Taught in module {term.moduleNumber}: {term.moduleTitle} →
            </Link>
          )}
        </span>
      )}
    </span>
  );
};
