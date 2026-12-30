import { useCallback, useMemo } from 'react';
import { useNavigate } from '@farm.js/native';
import { useMutation, useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { postExplainBackToChat } from '../chat/chatLearning';
import { groupSubCourses } from '../chat/chatTree';
import { readReadingLabel } from '../chat/paneReading';
import { setPaneReading } from '../chat/turnStore';
import { useLessonState } from '../engine/lesson';
import { showToast } from '../engine/toast';
import { readChatPath } from '../lib/routes';
import { deviceId } from '../platform/browserLearner';
import { useParentCourseLinks } from '../platform/generatedCourseHooks';

import type { ChatListRow, QuizResult } from '../../convex/lib/types';
import type { ShellCourse } from '../platform/model';

const OPEN_FAILED_MESSAGE = "Couldn't open the chat. Check your connection.";

const SIGNED_OUT_MESSAGE = 'Sign in to use the chat.';

export function useChatRows() {
  const rows = useQuery(anyApi.chats.mine, {}) as ChatListRow[] | undefined;
  const rowsByID = useMemo(() => new Map((rows ?? []).map((row) => [String(row.id), row])), [rows]);
  const subCoursesByParent = useMemo(() => groupSubCourses(rows ?? []), [rows]);
  return { rows, rowsByID, subCoursesByParent };
}

export function useCourseLesson(course: ShellCourse, moduleId: string) {
  const parentCourse = useParentCourseLinks(course.parentCourseId);
  return useLessonState({
    courseId: course.id,
    basePath: course.base,
    moduleId,
    modules: course.modules,
    deviceId: deviceId(),
    parentCourse
  });
}

export function useCourseChatId(slug: string): string | null {
  const { rows } = useChatRows();
  const row = rows?.find((candidate) => candidate.courseId === slug);
  return row ? String(row.id) : null;
}

export function useLatestQuizResult(chatId: string | null, moduleId: string): QuizResult | null | undefined {
  const quizResults = useQuery(anyApi.quizzes.listResults, chatId ? { chatId } : 'skip') as QuizResult[] | undefined;
  if (!quizResults) return undefined;
  return quizResults.find((quizResult) => quizResult.moduleId === moduleId) ?? null;
}

export function useCourseChatOpener(course: ShellCourse, slug: string, moduleId: string | null) {
  const navigate = useNavigate();
  const openForCourse = useMutation(anyApi.chats.openForCourse);
  const postExplainBack = useMutation(anyApi.explainBacks.post);
  const findChat = useCallback(async (): Promise<string | null> => {
    try {
      const chatId = (await openForCourse({ kind: 'generated', courseId: slug, title: course.title })) as string | null;
      if (chatId === null) showToast(SIGNED_OUT_MESSAGE);
      return chatId;
    } catch {
      showToast(OPEN_FAILED_MESSAGE);
      return null;
    }
  }, [openForCourse, slug, course.title]);
  const openChat = async () => {
    const chatId = await findChat();
    if (chatId === null) return;
    const sectionId = course.modules.find((candidate) => candidate.id === moduleId)?.pack?.sections[0]?.id ?? '';
    if (moduleId !== null)
      setPaneReading({
        chatId,
        position: { courseId: course.id, moduleId, sectionId },
        label: readReadingLabel(course, moduleId, sectionId)
      });
    navigate(readChatPath(chatId));
  };
  const answerInChat = async (subjectId: string) => {
    const chatId = await findChat();
    if (chatId === null) return;
    postExplainBackToChat(postExplainBack, chatId, course.id, subjectId);
    navigate(readChatPath(chatId));
  };
  return { findChat, openChat, answerInChat };
}
