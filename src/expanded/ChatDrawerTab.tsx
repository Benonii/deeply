import { openSignIn } from '../account';
import { CHAT_SIGN_IN_REASON, readChatToggleLabel } from './expandedParams';

import type { CourseChatState } from '../types';

interface ChatDrawerTabProps {
  chat: CourseChatState;
  hasUnseen: boolean;
  onOpen: () => void;
}

export const ChatDrawerTab = ({ chat, hasUnseen, onOpen }: ChatDrawerTabProps) => {
  if (chat.kind === 'signed-out') {
    return (
      <button className="xchat-tab" type="button" onClick={() => openSignIn(CHAT_SIGN_IN_REASON)}>
        <span className="xchat-tab-label">Chat</span>
      </button>
    );
  }
  if (chat.kind !== 'found') return null;
  return (
    <button
      className="xchat-tab"
      type="button"
      aria-controls="xchat"
      aria-expanded={false}
      aria-label={readChatToggleLabel(false, hasUnseen)}
      onClick={onOpen}
    >
      <span className="xchat-tab-label">Chat</span>
      {hasUnseen && <span className="xchat-dot" aria-hidden />}
    </button>
  );
};
