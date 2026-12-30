import { readMediaQueryMatch } from '../lib/hooks';
import { FINE_POINTER_MEDIA_QUERY, OTHER_LAYER_SELECTOR } from './layout';
import { readCourseLinkTarget } from './paneParams';

import type { MouseEvent } from 'react';

export function isTypingInPane(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement) || !target.closest('.cpane')) return false;
  return target.isContentEditable || target.closest('input, textarea, select') !== null;
}

export function isOtherLayerOpen(): boolean {
  return document.querySelector(OTHER_LAYER_SELECTOR) !== null;
}

function readAbsoluteURL(path: string): string {
  return new URL(path, window.location.origin).href;
}

export function openInNewTab(path: string) {
  window.open(readAbsoluteURL(path), '_blank', 'noopener');
}

function isPlainClick(event: MouseEvent): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export function openCourseLinkInPane(event: MouseEvent, courseBase: string, onOpenModule: (moduleId: string) => void) {
  if (event.defaultPrevented || !isPlainClick(event)) return;
  const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
  if (!(anchor instanceof HTMLAnchorElement) || (anchor.target && anchor.target !== '_self')) return;
  const url = new URL(anchor.href);
  if (url.origin !== window.location.origin) return;
  const target = readCourseLinkTarget(courseBase, url.pathname);
  if (!target) return;
  event.preventDefault();
  if (target === 'course') openInNewTab(`${url.pathname}${url.search}`);
  else onOpenModule(target.moduleId);
}

export function focusChatComposer() {
  document.querySelector<HTMLElement>('.chat-input')?.focus();
}

export function focusCoursePane() {
  document.querySelector<HTMLElement>('.cpane')?.focus({ preventScroll: true });
}

export function focusChatComposerOnFinePointer() {
  if (!readMediaQueryMatch(FINE_POINTER_MEDIA_QUERY)) return;
  focusChatComposer();
}
