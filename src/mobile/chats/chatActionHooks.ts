import { useState } from 'react';
import { useConvexConnectionState, useMutation } from 'convex/react';
import { anyApi } from 'convex/server';

import { readFirstDeleteStep } from '../../chat/chatDelete';
import { OFFLINE_PROBLEM, readChatRename, SAVE_FAILED_PROBLEM } from '../../chat/chatRename';
import { forgetCourseProgress } from '../../engine/progress';

import type { RemoveChatOutcome, SubCourseChoice } from '../../../convex/lib/types';
import type { ChatDeleteStep } from '../../types';

const REMOVE_FAILED_PROBLEM = 'The chat was not deleted. Try again.';

export function useChatRemoval(chatId: string, subCourseCount: number, onRemoved: () => void) {
  const removeChat = useMutation(anyApi.chats.remove);
  const [step, setStep] = useState<ChatDeleteStep>(() => readFirstDeleteStep(subCourseCount));
  const [isRemoving, setIsRemoving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const remove = async (subCourses?: SubCourseChoice) => {
    setIsRemoving(true);
    setProblem(null);
    try {
      const outcome = (await removeChat(subCourses ? { chatId, subCourses } : { chatId })) as RemoveChatOutcome;
      if (outcome.kind === 'choice needed') return setStep(readFirstDeleteStep(outcome.subCourseCount));
      if (outcome.kind === 'removed') forgetCourseProgress(outcome.removedCourseIds);
      onRemoved();
    } catch {
      setProblem(REMOVE_FAILED_PROBLEM);
    } finally {
      setIsRemoving(false);
    }
  };
  return { step, isRemoving, problem, remove };
}

export function useChatRename(chatId: string, currentTitle: string, onRenamed: () => void) {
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
      const isRenamed = (await renameChat({ chatId, title: chatRename.title })) as boolean;
      if (!isRenamed) return setProblem(SAVE_FAILED_PROBLEM);
      onRenamed();
    } catch {
      setProblem(SAVE_FAILED_PROBLEM);
    } finally {
      setIsSaving(false);
    }
  };
  return { isSaving, problem, rename };
}
