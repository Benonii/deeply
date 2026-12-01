import { useEffect, useMemo } from 'react';
import { useAui, useAuiState } from '@assistant-ui/react';
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { builtinCourses } from '../courses';
import { useProgress } from '../engine/progress';
import { readBuiltinModuleIds } from '../platform/model';
import { isImeKeyPress, isSecondEnterOnBlankLine } from './composerEnter';

import type { KeyboardEvent } from 'react';
import type { ChatListRow } from '../../convex/lib/types';
import type { ModulesDone } from '../types';

function readListSignature(rows: ChatListRow[]): string {
  return rows.map((row) => `${row.id}:${row.title}:${row.updatedAt}`).join('|');
}

export function useChatRows() {
  const rows = useQuery(anyApi.chats.mine, {}) as ChatListRow[] | undefined;
  const rowsByID = useMemo(() => new Map((rows ?? []).map((row) => [String(row.id), row])), [rows]);
  return { rows, rowsByID };
}

export function useActiveChatId(): string | undefined {
  return useAuiState(
    (state) => state.threads.threadItems.find((thread) => thread.id === state.threads.mainThreadId)?.remoteId
  );
}

export function useChatListReload(rows: ChatListRow[] | undefined) {
  const aui = useAui();
  const { isAuthenticated } = useConvexAuth();
  const signature = rows ? `${isAuthenticated}#${readListSignature(rows)}` : null;
  useEffect(() => {
    if (signature === null) return;
    aui.threads.reload().catch((caughtError: unknown) => {
      console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
    });
  }, [aui, signature]);
}

export function useBuiltinModulesDone(courseId: string): ModulesDone | null {
  const { progress } = useProgress(courseId);
  const course = builtinCourses.find((candidate) => candidate.id === courseId);
  if (!course) return null;
  const moduleIds = readBuiltinModuleIds(course);
  return { done: moduleIds.filter((moduleId) => progress.done[moduleId]).length, total: moduleIds.length };
}

export function useAdoptCourseChats() {
  const { isAuthenticated } = useConvexAuth();
  const adoptCourses = useMutation(anyApi.chats.adoptCourses);
  useEffect(() => {
    if (!isAuthenticated) return;
    adoptCourses({}).catch((caughtError: unknown) => {
      console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
    });
  }, [isAuthenticated, adoptCourses]);
}

export function useSendOnSecondEnter() {
  const aui = useAui();
  return (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const textarea = event.currentTarget;
    const isSecondEnter = isSecondEnterOnBlankLine({
      key: event.key,
      hasModifier: event.shiftKey || event.ctrlKey || event.metaKey || event.altKey,
      isComposing: isImeKeyPress(event.nativeEvent),
      selection: { text: textarea.value, start: textarea.selectionStart, end: textarea.selectionEnd }
    });
    if (!isSecondEnter || aui.thread.getState().isRunning) return;
    event.preventDefault();
    aui.composer.setText(textarea.value.trimEnd());
    textarea.form?.requestSubmit();
  };
}
