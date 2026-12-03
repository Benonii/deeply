import type { ChatListRow } from '../../convex/lib/types';
import type { PaneModuleEntry, PaneRowState } from '../types';

export const PANE_MODULE_PARAMETER = 'm';

const MODULE_POSITION_PATTERN = /^\d{1,4}$/;

export function readPaneModuleValue(rawParameter: string | null | undefined): string | null {
  const trimmed = rawParameter?.trim();
  return trimmed ? trimmed : null;
}

function findFirstReadyIndex(modules: PaneModuleEntry[]): number {
  return Math.max(
    0,
    modules.findIndex((courseModule) => courseModule.status === 'ready')
  );
}

export function resolvePaneModuleIndex(modules: PaneModuleEntry[], moduleParameter: string): number | null {
  if (modules.length === 0) return null;
  if (MODULE_POSITION_PATTERN.test(moduleParameter)) {
    const index = Number(moduleParameter) - 1;
    if (index >= 0 && index < modules.length) return index;
  }
  const indexByID = modules.findIndex((courseModule) => courseModule.id === moduleParameter);
  return indexByID >= 0 ? indexByID : findFirstReadyIndex(modules);
}

export function formatPaneModuleParameter(index: number): string {
  return String(index + 1);
}

export function readAdjacentModuleIndex(moduleCount: number, index: number, step: -1 | 1): number | null {
  const nextIndex = index + step;
  return nextIndex >= 0 && nextIndex < moduleCount ? nextIndex : null;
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

export function canShowPane({ row, isRowLoading }: PaneRowState): boolean {
  return isCourseReady(row) || (row === undefined && isRowLoading);
}

export function isCardForChat(card: { requestId: string | null; href: string | null }, row: ChatListRow): boolean {
  if (card.requestId !== null && card.requestId === row.requestId) return true;
  return row.courseId !== null && card.href === `/g/${row.courseId}`;
}
