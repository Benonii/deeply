import { useMemo } from 'react';
import { useAui } from '@assistant-ui/react';
import { useMutation } from 'convex/react';
import { anyApi } from 'convex/server';

import { listModuleQuestions } from '../../convex/lib/quiz';
import { showToast } from '../engine/toast';
import { focusChatComposer } from './paneDom';
import { readReadingLabel } from './paneReading';
import { setPaneReading } from './turnStore';

import type { ExplainBackPostResult } from '../../convex/lib/types';
import type { ShellCourse } from '../platform/model';
import type { AskSelection, LearningHost, PaneLearningInput } from '../types';

const GENERATED_COURSE_PREFIX = 'g-';

const POST_FAILED_MESSAGE = "Couldn't post that to the chat. Try again.";

function countQuestions(course: ShellCourse, moduleId: string): number {
  const pack = course.modules.find((courseModule) => courseModule.id === moduleId)?.pack;
  return pack ? listModuleQuestions(pack).length : 0;
}

function reportPostResult(postResult: ExplainBackPostResult) {
  if (postResult.status === 'auth') showToast('Sign in to answer in the chat.');
  if (postResult.status === 'invalid') showToast(postResult.message);
}

export function usePaneLearningHost({ chatId, course, moduleId, isSheet, onOpenQuiz, onClose }: PaneLearningInput) {
  const aui = useAui();
  const postExplainBack = useMutation(anyApi.explainBacks.post);
  return useMemo((): LearningHost | null => {
    if (!course.id.startsWith(GENERATED_COURSE_PREFIX)) return null;
    const landInChat = () => {
      if (isSheet) onClose();
      requestAnimationFrame(focusChatComposer);
    };
    return {
      questionCount: (questionModuleId) => countQuestions(course, questionModuleId),
      openQuiz: onOpenQuiz,
      postExplainBack: (subjectId) => {
        landInChat();
        postExplainBack({ chatId, courseId: course.id, subjectId })
          .then((postResult: ExplainBackPostResult) => reportPostResult(postResult))
          .catch(() => showToast(POST_FAILED_MESSAGE));
      },
      askInChat: (selection: AskSelection) => {
        setPaneReading({
          chatId,
          position: { courseId: course.id, moduleId, sectionId: selection.sectionId },
          label: readReadingLabel(course, moduleId, selection.sectionId)
        });
        aui
          .thread()
          .composer()
          .setQuote({ text: selection.quote, messageId: `pane:${moduleId}:${selection.sectionId}` });
        window.getSelection()?.removeAllRanges();
        landInChat();
      }
    };
  }, [aui, chatId, course, moduleId, isSheet, onOpenQuiz, onClose, postExplainBack]);
}
