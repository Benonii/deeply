import { useMemo } from 'react';
import { useMutation } from 'convex/react';
import { anyApi } from 'convex/server';

import { openSignIn } from '../account';
import { isGeneratedCourse, postExplainBackToChat, readSelectionQuote } from '../chat/chatLearning';
import { showToast } from '../engine/toast';
import { CHAT_SIGN_IN_REASON } from './expandedParams';

import type { ShellCourse } from '../platform/model';
import type { ChatQuoteData } from '../../convex/lib/types';
import type { AskSelection, CourseChatState, LearningHost } from '../types';

const CHAT_LOADING_MESSAGE = 'The chat is still loading. Try again in a moment.';

interface ExpandedLearningInput {
  course: ShellCourse;
  chat: CourseChatState;
  moduleId: string;
  onOpenChat: () => void;
  onQuote: (quote: ChatQuoteData) => void;
}

function signInToChat() {
  window.getSelection()?.removeAllRanges();
  openSignIn(CHAT_SIGN_IN_REASON);
}

export function useExpandedLearningHost({ course, chat, moduleId, onOpenChat, onQuote }: ExpandedLearningInput) {
  const postExplainBack = useMutation(anyApi.explainBacks.post);
  return useMemo((): LearningHost | null => {
    if (chat.kind === 'offline' || chat.kind === 'missing') return null;
    const isGenerated = isGeneratedCourse(course);
    if (chat.kind === 'signed-out')
      return { quiz: null, postExplainBack: isGenerated ? signInToChat : null, askInChat: signInToChat };
    const chatId = chat.kind === 'found' ? chat.chatId : null;
    return {
      quiz: null,
      postExplainBack: isGenerated
        ? (subjectId) => {
            if (!chatId) {
              showToast(CHAT_LOADING_MESSAGE);
              return;
            }
            onOpenChat();
            postExplainBackToChat(postExplainBack, chatId, course.id, subjectId);
          }
        : null,
      askInChat: (selection: AskSelection) => {
        onQuote(readSelectionQuote(chatId, course, moduleId, selection));
        onOpenChat();
      }
    };
  }, [chat, course, moduleId, onOpenChat, onQuote, postExplainBack]);
}
