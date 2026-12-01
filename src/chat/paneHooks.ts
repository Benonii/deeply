import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';
import { usePathname, useSearchParams } from '@farm.js/core/navigation';
import { asString, useQueryState } from '@farm.js/core/query/client';

import { builtinCourses } from '../courses';
import { useMediaQuery } from '../lib/hooks';
import { readChatPath } from '../lib/routes';
import { DEEPLY_BRAND } from '../engine/theme';
import { fromBuiltin, fromGenerated, listBuiltinModuleLinks, listGeneratedModuleLinks } from '../platform/model';
import { PANE_CLOSE_MILLISECONDS, REDUCED_MOTION_QUERY, SHEET_CLOSE_DISTANCE } from './layout';
import { isOtherLayerOpen, isTypingInPane } from './paneDom';
import { PANE_MODULE_PARAMETER, readPaneModuleValue } from './paneParams';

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

function useBuiltinPaneCourse(courseId: string | null): ShellCourse | null {
  return useMemo(() => {
    const course = builtinCourses.find((candidate) => candidate.id === courseId);
    return course ? fromBuiltin(course) : null;
  }, [courseId]);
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
  const builtin = useBuiltinPaneCourse(isGenerated ? null : (row?.courseId ?? null));
  return isGenerated ? generated : builtin;
}

export function useParentCourseLinks(parentCourseId: string | null | undefined): ParentCourseLinks | null {
  const builtin = parentCourseId ? builtinCourses.find((course) => course.id === parentCourseId) : undefined;
  const slug = parentCourseId && !builtin ? parentCourseId : null;
  const generated = useQuery(anyApi.courses.getBySlug, slug ? { slug } : 'skip') as
    | GeneratedCourseDocument
    | null
    | undefined;
  return useMemo(() => {
    if (builtin) return { base: `/c/${builtin.id}`, modules: listBuiltinModuleLinks(builtin) };
    if (!generated) return null;
    return { base: `/g/${generated.course.slug}`, modules: listGeneratedModuleLinks(generated) };
  }, [builtin, generated]);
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

export function useSheetDrag(onClose: () => void) {
  const [offset, setOffset] = useState(0);
  const dragStartReference = useRef<number | null>(null);
  const finishDrag = () => {
    const shouldClose = offset > SHEET_CLOSE_DISTANCE;
    dragStartReference.current = null;
    setOffset(0);
    if (shouldClose) onClose();
  };
  const handlers = {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      dragStartReference.current = event.clientY;
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (dragStartReference.current === null) return;
      setOffset(Math.max(0, event.clientY - dragStartReference.current));
    },
    onPointerUp: finishDrag,
    onPointerCancel: finishDrag
  };
  return { handlers, style: offset > 0 ? { transform: `translateY(${offset}px)`, transition: 'none' } : undefined };
}

export function useChatIsEmpty(chatId: string | undefined, shouldCheck: boolean): boolean | undefined {
  const saved = useQuery(anyApi.chats.get, chatId && shouldCheck ? { chatId } : 'skip') as
    | { messages: unknown[] }
    | null
    | undefined;
  if (!saved) return undefined;
  return saved.messages.length === 0;
}
