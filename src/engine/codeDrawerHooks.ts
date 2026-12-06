import { useEffect } from 'react';

import type { RefObject } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

function listFocusable(dialog: HTMLElement): HTMLElement[] {
  return [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (focusableElement) => focusableElement.offsetParent !== null
  );
}

function keepFocusInside(dialog: HTMLElement, event: KeyboardEvent) {
  if (event.key !== 'Tab') return;
  const focusable = listFocusable(dialog);
  const first = focusable[0];
  const last = focusable.at(-1);
  if (first === undefined || last === undefined) return;
  const isInside = dialog.contains(document.activeElement);
  if (event.shiftKey && (document.activeElement === first || !isInside)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (document.activeElement === last || !isInside)) {
    event.preventDefault();
    first.focus();
  }
}

export function useDialogFocus(isOpen: boolean, dialogReference: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const dialog = dialogReference.current;
    if (!isOpen || dialog === null) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    listFocusable(dialog)[0]?.focus();
    const trapFocus = (event: KeyboardEvent) => keepFocusInside(dialog, event);
    document.addEventListener('keydown', trapFocus);
    return () => {
      document.removeEventListener('keydown', trapFocus);
      opener?.focus();
    };
  }, [isOpen, dialogReference]);
}
