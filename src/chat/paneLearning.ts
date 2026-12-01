import { useMemo } from 'react';
import { useAui } from '@assistant-ui/react';
import { useMutation } from 'convex/react';
import { anyApi } from 'convex/server';

import { countQuestions, isGeneratedCourse, postExplainBackToChat, readSelectionQuote } from './chatLearning';
import { addQuoteToComposer } from './chatQuotes';
import { focusChatComposer } from './paneDom';
import { buildSelectionProposal } from './subCourseProposal';
import { openSubCourseConfirm } from './subCourseStore';

import type { AskSelection, LearningHost, PaneLearningInput } from '../types';

export function usePaneLearningHost({ chatId, course, moduleId, isSheet, onOpenQuiz, onClose }: PaneLearningInput) {
  const aui = useAui();
  const postExplainBack = useMutation(anyApi.explainBacks.post);
  return useMemo((): LearningHost => {
    const landInChat = () => {
      if (isSheet) onClose();
      requestAnimationFrame(focusChatComposer);
    };
    const isGenerated = isGeneratedCourse(course);
    return {
      quiz: isGenerated
        ? { questionCount: (questionModuleId) => countQuestions(course, questionModuleId), openQuiz: onOpenQuiz }
        : null,
      postExplainBack: isGenerated
        ? (subjectId) => {
            landInChat();
            postExplainBackToChat(postExplainBack, chatId, course.id, subjectId);
          }
        : null,
      askInChat: (selection: AskSelection) => {
        void addQuoteToComposer(aui.thread().composer(), readSelectionQuote(chatId, course, moduleId, selection));
        landInChat();
      },
      ...(course.generating
        ? {}
        : {
            goDeeper: (selection: AskSelection) => {
              const position = { moduleId, sectionId: selection.sectionId };
              const proposal = buildSelectionProposal(course, position, selection.quote);
              window.getSelection()?.removeAllRanges();
              if (proposal) openSubCourseConfirm({ chatId, proposal });
              if (isSheet) onClose();
            }
          })
    };
  }, [aui, chatId, course, moduleId, isSheet, onOpenQuiz, onClose, postExplainBack]);
}
