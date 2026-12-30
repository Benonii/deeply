import { openSignIn } from '../account';
import { CHAT_SIGN_IN_REASON, readChatToggleLabel } from './expandedParams';

import type { CourseChatState } from '../types';

interface ExpandedChatToggleProps {
  chat: CourseChatState;
  isChatOpen: boolean;
  hasUnseen: boolean;
  onToggle: () => void;
}

export const ExpandedChatToggle = ({ chat, isChatOpen, hasUnseen, onToggle }: ExpandedChatToggleProps) => {
  if (chat.kind === 'offline' || chat.kind === 'missing') return null;
  if (chat.kind === 'signed-out') {
    return (
      <button className="btn ghost xwin-chat-toggle" type="button" onClick={() => openSignIn(CHAT_SIGN_IN_REASON)}>
        Chat
      </button>
    );
  }
  return (
    <button
      className="btn ghost xwin-chat-toggle"
      type="button"
      data-shortcut-id="toggle-chat"
      aria-controls="xchat"
      aria-expanded={isChatOpen}
      aria-label={readChatToggleLabel(isChatOpen, hasUnseen)}
      disabled={chat.kind === 'loading'}
      onClick={onToggle}
    >
      Chat
      {hasUnseen && <span className="xchat-dot" aria-hidden />}
    </button>
  );
};
