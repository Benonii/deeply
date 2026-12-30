import { useMemo } from 'react';
import { useAui } from '@assistant-ui/react';
import { useMutation, useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { countQuestions, postExplainBackToChat, readSelectionQuote } from './chatLearning';
import { addQuoteToComposer } from './chatQuotes';
import { usePaneControl } from './paneControl';
import { focusChatComposer } from './paneDom';
import { buildSelectionProposal } from './subCourseProposal';
import { openSubCourseConfirm } from './subCourseStore';

import type { QuizResult } from '../../convex/lib/types';
import type { AskSelection, LearningHost, PaneLearningInput } from '../types';

export function usePaneLearningHost({ chatId, course, moduleId, isSheet, onOpenQuiz, onClose }: PaneLearningInput) {
  const aui = useAui();
  const { showChatDock } = usePaneControl();
  const postExplainBack = useMutation(anyApi.explainBacks.post);
  const quizResults = useQuery(anyApi.quizzes.listResults, { chatId }) as QuizResult[] | undefined;
  return useMemo((): LearningHost => {
    const revealChat = () => (isSheet ? onClose() : showChatDock());
    const landInChat = () => {
      revealChat();
      requestAnimationFrame(focusChatComposer);
    };
    return {
      quiz: {
        questionCount: (questionModuleId) => countQuestions(course, questionModuleId),
        openQuiz: onOpenQuiz,
        readResult: (resultModuleId) =>
          quizResults?.find((quizResult) => quizResult.moduleId === resultModuleId) ?? null
      },
      postExplainBack: (subjectId) => {
        landInChat();
        postExplainBackToChat(postExplainBack, chatId, course.id, subjectId);
      },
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
              revealChat();
            }
          })
    };
  }, [aui, chatId, course, moduleId, isSheet, onOpenQuiz, onClose, showChatDock, postExplainBack, quizResults]);
}
