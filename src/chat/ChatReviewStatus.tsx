import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { useActiveChatId } from './chatHooks';

import type { QuizReviewStatus } from '../../convex/lib/types';

export const ChatReviewStatus = () => {
  const chatId = useActiveChatId();
  const status = useQuery(anyApi.quizzes.reviewStatus, chatId ? { chatId } : 'skip') as QuizReviewStatus | undefined;
  if (!status?.isReviewing) return null;
  return (
    <p className="chat-thinking chat-reviewing" role="status">
      Quiz done, reviewing…
    </p>
  );
};
