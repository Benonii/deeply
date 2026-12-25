import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAui, useAuiState } from '@assistant-ui/react';
import { useConvexAuth, useConvexConnectionState, useMutation, useQuery } from 'convex/react';
import { anyApi } from 'convex/server';
import { navigateTo } from '@farm.js/core/client';

import { forgetCourseProgress, renameProgressCourse } from '../engine/progress';
import { deviceId } from '../platform/browserLearner';
import { readFirstDeleteStep } from './chatDelete';
import { setChatExpanded } from './chatFolds';
import { OFFLINE_PROBLEM, SAVE_FAILED_PROBLEM, SAVE_WAITING_PROBLEM } from './chatRename';
import { readChatRename } from './chatRename';
import { groupSubCourses, readListedParent } from './chatTree';
import { isImeKeyPress, isSecondEnterOnBlankLine } from './composerEnter';
import { readCourseIcon } from './courseIcons';

import type { KeyboardEvent } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { ChatListRow, ConvertedCourse, RemoveChatOutcome, SubCourseChoice } from '../../convex/lib/types';
import type { ChatDeleteStep } from '../types';

function readListSignature(rows: ChatListRow[]): string {
  return rows.map((row) => `${row.id}:${row.title}:${row.updatedAt}:${row.parentChatId}`).join('|');
}

export function useChatRows() {
  const rows = useQuery(anyApi.chats.mine, {}) as ChatListRow[] | undefined;
  const rowsByID = useMemo(() => new Map((rows ?? []).map((row) => [String(row.id), row])), [rows]);
  const subCoursesByParent = useMemo(() => groupSubCourses(rows ?? []), [rows]);
  return { rows, rowsByID, subCoursesByParent };
}

export function useCourseIcon(row: ChatListRow | undefined, title: string): LucideIcon | null {
  const { rowsByID } = useChatRows();
  return readCourseIcon(title, readListedParent(row, rowsByID)?.title);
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

export function useConvertRetiredCourses() {
  const convert = useMutation(anyApi.retiredCourses.convert);
  return useCallback(async (): Promise<ConvertedCourse[]> => {
    const converted = (await convert({ deviceId: deviceId() })) as ConvertedCourse[];
    for (const course of converted) renameProgressCourse(course.retiredCourseId, course.learnerCourseId);
    return converted;
  }, [convert]);
}

export function useAdoptCourseChats() {
  const { isAuthenticated } = useConvexAuth();
  const adoptCourses = useMutation(anyApi.chats.adoptCourses);
  const convertRetiredCourses = useConvertRetiredCourses();
  useEffect(() => {
    if (!isAuthenticated) return;
    const reportError = (caughtError: unknown) =>
      console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
    convertRetiredCourses().catch(reportError);
    adoptCourses({}).catch(reportError);
  }, [isAuthenticated, adoptCourses, convertRetiredCourses]);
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

function hasRemovedChat(outcome: RemoveChatOutcome, chatId: string | undefined): boolean {
  return outcome.kind === 'removed' && outcome.removedChatIds.some((removedChatId) => String(removedChatId) === chatId);
}

export function useRemoveChat(chatId: string, subCourseCount: number, onRemoved: () => void) {
  const removeChat = useMutation(anyApi.chats.remove);
  const activeChatId = useActiveChatId();
  const [step, setStep] = useState<ChatDeleteStep>(() => readFirstDeleteStep(subCourseCount));
  const [isRemoving, setIsRemoving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const remove = async (subCourses?: SubCourseChoice) => {
    setIsRemoving(true);
    setProblem(null);
    try {
      const outcome: RemoveChatOutcome = await removeChat({ chatId, subCourses });
      if (outcome.kind === 'choice needed') return setStep(readFirstDeleteStep(outcome.subCourseCount));
      if (outcome.kind === 'removed') forgetCourseProgress(outcome.removedCourseIds);
      if (hasRemovedChat(outcome, activeChatId)) navigateTo('/', { replace: true });
      onRemoved();
    } catch (caughtError) {
      setProblem(caughtError instanceof Error ? caughtError.message : String(caughtError));
    } finally {
      setIsRemoving(false);
    }
  };
  return { step, isRemoving, problem, remove };
}

export function useRenameChat(chatId: string, currentTitle: string, onRenamed: () => void) {
  const renameChat = useMutation(anyApi.chats.rename);
  const { isWebSocketConnected } = useConvexConnectionState();
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const rename = async (typedName: string) => {
    const chatRename = readChatRename(typedName, currentTitle);
    if (chatRename.kind === 'unchanged') return onRenamed();
    if (chatRename.kind === 'rejected') return setProblem(chatRename.problem);
    if (!isWebSocketConnected) return setProblem(OFFLINE_PROBLEM);
    setIsSaving(true);
    setProblem(null);
    try {
      const isRenamed: boolean = await renameChat({ chatId, title: chatRename.title });
      if (!isRenamed) return setProblem(SAVE_FAILED_PROBLEM);
      onRenamed();
    } catch (caughtError) {
      console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
      setProblem(SAVE_FAILED_PROBLEM);
    } finally {
      setIsSaving(false);
    }
  };
  const isWaitingToSave = isSaving && !isWebSocketConnected;
  const clearProblem = () => setProblem(null);
  return { isSaving, problem: isWaitingToSave ? SAVE_WAITING_PROBLEM : problem, clearProblem, rename };
}

export function useUnfoldOpenSubCourse() {
  const chatId = useActiveChatId();
  const { rowsByID } = useChatRows();
  const parentChatId = readListedParent(chatId ? rowsByID.get(chatId) : undefined, rowsByID)?.id;
  useEffect(() => {
    if (chatId && parentChatId) setChatExpanded(String(parentChatId), true);
  }, [chatId, parentChatId]);
}
