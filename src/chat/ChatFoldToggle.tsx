import { PaneIcon } from './PaneIcon';
import { setChatFolded } from './chatFolds';

interface ChatFoldToggleProps {
  chatId: string;
  title: string;
  isFolded: boolean;
}

export const ChatFoldToggle = ({ chatId, title, isFolded }: ChatFoldToggleProps) => (
  <button
    className={`chat-item-tool chat-item-fold ${isFolded ? 'is-folded' : ''}`}
    type="button"
    aria-expanded={!isFolded}
    aria-label={`${isFolded ? 'Show' : 'Hide'} sub-courses of ${title}`}
    title={isFolded ? 'Show sub-courses' : 'Hide sub-courses'}
    onClick={() => setChatFolded(chatId, !isFolded)}
  >
    <PaneIcon name="menu" />
  </button>
);
