import { ChevronDown } from 'lucide-react';

import { setChatExpanded } from './chatFolds';

interface ChatFoldToggleProps {
  chatId: string;
  title: string;
  isExpanded: boolean;
}

export const ChatFoldToggle = ({ chatId, title, isExpanded }: ChatFoldToggleProps) => (
  <button
    className={`chat-item-tool chat-item-fold ${isExpanded ? 'is-expanded' : ''}`}
    type="button"
    aria-expanded={isExpanded}
    aria-label={`${isExpanded ? 'Hide' : 'Show'} sub-courses of ${title}`}
    data-tooltip={isExpanded ? 'Hide sub-courses' : 'Show sub-courses'}
    onClick={() => setChatExpanded(chatId, !isExpanded)}
  >
    <ChevronDown className="chat-item-fold-icon" size={16} strokeWidth={1.75} aria-hidden />
  </button>
);
