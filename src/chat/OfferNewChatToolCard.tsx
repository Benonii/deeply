import { navigateTo } from '@farm.js/core/client';
import { MessageSquarePlus } from 'lucide-react';

import { savePendingQuestion } from './pendingQuestion';

import type { ToolCallMessagePartProps } from '@assistant-ui/react';
import type { OfferNewChatOutcome } from '../../convex/lib/types';

export const OfferNewChatToolCard = ({ result }: ToolCallMessagePartProps<unknown, OfferNewChatOutcome>) => {
  if (result?.kind !== 'offered') return null;
  const askInNewChat = () => {
    savePendingQuestion(result.question);
    navigateTo('/');
  };
  return (
    <button className="chat-action chat-action-labelled chat-new-chat-offer" type="button" onClick={askInNewChat}>
      <MessageSquarePlus size={14} aria-hidden />
      <span>Ask in a new chat</span>
    </button>
  );
};
