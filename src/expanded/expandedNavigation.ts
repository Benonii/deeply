import { pushState } from '@farm.js/core/client';

import { isInsideCourse, readExpandedHref } from './expandedParams';

import type { MouseEvent } from 'react';

function isPlainClick(event: MouseEvent): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

function readCourseAnchorURL(event: MouseEvent, courseBase: string): URL | null {
  const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
  if (!(anchor instanceof HTMLAnchorElement) || (anchor.target && anchor.target !== '_self')) return null;
  const url = new URL(anchor.href);
  if (url.origin !== window.location.origin || !isInsideCourse(courseBase, url.pathname)) return null;
  return url;
}

export function openExpandedPath(pathname: string, isChatOpen: boolean) {
  const href = readExpandedHref(pathname, isChatOpen);
  if (href === `${window.location.pathname}${window.location.search}`) return;
  pushState(null, href);
}

export function switchCourseLinksInPlace(event: MouseEvent, courseBase: string, isChatOpen: boolean) {
  if (event.defaultPrevented || !isPlainClick(event)) return;
  const url = readCourseAnchorURL(event, courseBase);
  if (!url) return;
  event.preventDefault();
  openExpandedPath(url.pathname, isChatOpen);
}
