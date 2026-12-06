import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';
import { usePathname, useSearchParams } from '@farm.js/core/navigation';
import { asString, useQueryState } from '@farm.js/core/query/client';

import { useMediaQuery } from '../lib/hooks';
import { readChatPath } from '../lib/routes';
import { DEEPLY_BRAND } from '../engine/theme';
import { fromGenerated, listGeneratedModuleLinks } from '../platform/model';
import { PANE_CLOSE_MILLISECONDS, REDUCED_MOTION_QUERY } from './layout';
import { isOtherLayerOpen, isTypingInPane } from './paneDom';
import { PANE_MODULE_PARAMETER, readPaneModuleValue } from './paneParams';
import { SHEET_DRAG_START_DISTANCE, SHEET_SETTLE_MILLISECONDS, readDragVelocity } from './sheetDrag';
import { readReleaseVelocity, shouldCloseSheet, shouldStartSheetDrag } from './sheetDrag';

import type { PointerEvent } from 'react';
import type { ChatListRow } from '../../convex/lib/types';
import type { GeneratedCourseDocument, ShellCourse } from '../platform/model';
import type { ParentCourseLinks } from '../types';

export function usePaneModuleParameter(routeChatId: string | undefined) {
  const [, pushModuleParameter] = useQueryState(PANE_MODULE_PARAMETER, asString);
  const [, replaceModuleParameter] = useQueryState(PANE_MODULE_PARAMETER, asString, { history: 'replaceState' });
  const searchParameters = useSearchParams();
  const pathname = usePathname();
  const isSettled = routeChatId !== undefined && pathname === readChatPath(routeChatId);
  const moduleParameter = isSettled ? readPaneModuleValue(searchParameters.get(PANE_MODULE_PARAMETER)) : null;
  return { moduleParameter, isSettled, pushModuleParameter, replaceModuleParameter };
}

export function usePaneCourse(row: ChatListRow | undefined): ShellCourse | null | undefined {
  const isGenerated = row?.course?.kind === 'generated';
  const slug = isGenerated ? row?.courseId : null;
  const generatedCourse = useQuery(anyApi.courses.getBySlug, slug ? { slug } : 'skip') as
    | GeneratedCourseDocument
    | null
    | undefined;
  const generated = useMemo(
    () => (generatedCourse ? fromGenerated(generatedCourse, DEEPLY_BRAND) : generatedCourse),
    [generatedCourse]
  );
  return isGenerated ? generated : null;
}

export function useParentCourseLinks(parentCourseId: string | null | undefined): ParentCourseLinks | null {
  const generated = useQuery(anyApi.courses.getBySlug, parentCourseId ? { slug: parentCourseId } : 'skip') as
    | GeneratedCourseDocument
    | null
    | undefined;
  return useMemo(() => {
    if (!generated) return null;
    return { base: `/g/${generated.course.slug}`, modules: listGeneratedModuleLinks(generated) };
  }, [generated]);
}

export function usePanePresence(isOpen: boolean) {
  const prefersReducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const [isShown, setIsShown] = useState(isOpen);
  if (isOpen && !isShown) setIsShown(true);
  useEffect(() => {
    if (isOpen || !isShown) return;
    const timer = setTimeout(() => setIsShown(false), prefersReducedMotion ? 0 : PANE_CLOSE_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [isOpen, isShown, prefersReducedMotion]);
  return { isShown: isOpen || isShown, isClosing: !isOpen && isShown };
}

export function useEscapeToClose(isActive: boolean, onClose: () => void) {
  const closeReference = useRef(onClose);
  closeReference.current = onClose;
  useEffect(() => {
    if (!isActive) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (isTypingInPane(event.target) || isOtherLayerOpen()) return;
      closeReference.current();
    };
    document.addEventListener('keydown', closeOnEscape, true);
    return () => document.removeEventListener('keydown', closeOnEscape, true);
  }, [isActive]);
}

function swallowNextClick() {
  const swallow = (event: MouseEvent) => {
    event.stopPropagation();
    event.preventDefault();
  };
  window.addEventListener('click', swallow, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0);
}

interface SheetDragState {
  startY: number;
  lastY: number;
  lastTime: number;
  velocity: number;
  offset: number;
  isMoving: boolean;
}

function moveSheet(sheet: HTMLElement, offset: number) {
  sheet.style.translate = offset > 0 ? `0 ${offset}px` : '';
}

export function useSheetDrag(onClose: () => void, isOpen: boolean) {
  const prefersReducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const dragReference = useRef<SheetDragState | null>(null);
  const sheetReference = useRef<HTMLElement | null>(null);
  const closeTimerReference = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearTimeout(closeTimerReference.current ?? undefined), []);
  useEffect(() => {
    const sheet = sheetReference.current;
    if (!sheet) return;
    if (isOpen) {
      moveSheet(sheet, 0);
      return;
    }
    const timer = setTimeout(() => moveSheet(sheet, 0), PANE_CLOSE_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [isOpen]);
  const finishDrag = (event: PointerEvent<HTMLElement>) => {
    const drag = dragReference.current;
    dragReference.current = null;
    if (!drag?.isMoving) return;
    const sheet = event.currentTarget;
    sheet.classList.remove('is-dragging');
    swallowNextClick();
    const sheetHeight = sheet.getBoundingClientRect().height;
    const velocity = readReleaseVelocity(drag.velocity, event.timeStamp - drag.lastTime);
    if (!shouldCloseSheet(drag.offset, velocity, sheetHeight)) {
      moveSheet(sheet, 0);
      return;
    }
    if (prefersReducedMotion) {
      onClose();
      return;
    }
    moveSheet(sheet, sheetHeight);
    closeTimerReference.current = setTimeout(onClose, SHEET_SETTLE_MILLISECONDS);
  };
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || !shouldStartSheetDrag(event.target)) return;
      dragReference.current = {
        startY: event.clientY,
        lastY: event.clientY,
        lastTime: event.timeStamp,
        velocity: 0,
        offset: 0,
        isMoving: false
      };
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const drag = dragReference.current;
      if (!drag) return;
      const distance = event.clientY - drag.startY;
      const sheet = event.currentTarget;
      if (!drag.isMoving) {
        if (distance < -SHEET_DRAG_START_DISTANCE) dragReference.current = null;
        if (distance <= SHEET_DRAG_START_DISTANCE) return;
        drag.isMoving = true;
        sheetReference.current = sheet;
        sheet.setPointerCapture(event.pointerId);
        sheet.classList.add('is-dragging');
      }
      drag.velocity = readDragVelocity(drag.velocity, event.clientY - drag.lastY, event.timeStamp - drag.lastTime);
      drag.lastY = event.clientY;
      drag.lastTime = event.timeStamp;
      drag.offset = Math.max(0, distance);
      moveSheet(sheet, drag.offset);
    },
    onPointerUp: finishDrag,
    onPointerCancel: finishDrag
  };
}
