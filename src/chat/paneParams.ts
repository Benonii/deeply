import { readChatPath } from '../lib/routes';

import type { ChatListRow } from '../../convex/lib/types';
import type { PaneModuleEntry } from '../types';

export const PANE_MODULE_PARAM = 'm';

const MODULE_POSITION_PATTERN = /^\d{1,4}$/;

export function readPaneModuleParam(search: string | URLSearchParams): string | null {
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;
  const value = params.get(PANE_MODULE_PARAM)?.trim();
  return value ? value : null;
}

function findFirstReadyIndex(modules: PaneModuleEntry[]): number {
  return Math.max(
    0,
    modules.findIndex((courseModule) => courseModule.status === 'ready')
  );
}

export function resolvePaneModuleIndex(modules: PaneModuleEntry[], param: string): number | null {
  if (modules.length === 0) return null;
  if (MODULE_POSITION_PATTERN.test(param)) {
    const index = Number(param) - 1;
    if (index >= 0 && index < modules.length) return index;
  }
  const indexByID = modules.findIndex((courseModule) => courseModule.id === param);
  return indexByID >= 0 ? indexByID : findFirstReadyIndex(modules);
}

export function formatPaneModuleParam(index: number): string {
  return String(index + 1);
}

export function readAdjacentModuleIndex(moduleCount: number, index: number, step: -1 | 1): number | null {
  const nextIndex = index + step;
  return nextIndex >= 0 && nextIndex < moduleCount ? nextIndex : null;
}

export function readPanePath(chatId: string, moduleParam: string | null): string {
  const path = readChatPath(chatId);
  return moduleParam === null ? path : `${path}?${PANE_MODULE_PARAM}=${encodeURIComponent(moduleParam)}`;
}

export function readExpandedModulePath(courseBase: string, moduleId: string): string {
  return `${courseBase}/m/${encodeURIComponent(moduleId)}`;
}

export function readCourseLinkTarget(courseBase: string, pathname: string): { moduleId: string } | 'course' | null {
  if (pathname !== courseBase && !pathname.startsWith(`${courseBase}/`)) return null;
  const match = /^\/m\/([^/]+)\/?$/.exec(pathname.slice(courseBase.length));
  return match?.[1] ? { moduleId: decodeURIComponent(match[1]) } : 'course';
}

export function isCourseReady(row: ChatListRow | undefined): boolean {
  return Boolean(row?.courseId && row.course?.status.kind === 'ready');
}

export function isCardForChat(card: { requestId: string | null; href: string | null }, row: ChatListRow): boolean {
  if (card.requestId !== null && card.requestId === row.requestId) return true;
  return row.courseId !== null && card.href === `/g/${row.courseId}`;
}
