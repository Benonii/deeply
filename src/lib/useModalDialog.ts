import { useEffect, useRef } from 'react';

import type { KeyboardEvent } from 'react';

export function useModalDialog() {
  const dialogReference = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialogReference.current?.showModal();
  }, []);
  const close = () => dialogReference.current?.close();
  const keepEscapeInside = (event: KeyboardEvent) => {
    if (event.key === 'Escape') event.stopPropagation();
  };
  return { dialogReference, close, keepEscapeInside };
}
