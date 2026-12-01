import { PaneIcon } from '../chat/PaneIcon';
import { useEscapeToClose } from '../chat/paneHooks';
import { ChatDrawerThread } from './ChatDrawerThread';
import { useDrawerFocus } from './expandedHooks';

import type { ChatQuoteData } from '../../convex/lib/types';

interface ChatDrawerProps {
  chatId: string;
  isOpen: boolean;
  isModal: boolean;
  threadVersion: number;
  pendingQuote: ChatQuoteData | null;
  onQuoteTaken: () => void;
  onClose: () => void;
  onOpenModule: (moduleParameter: string | undefined) => void;
}

export const ChatDrawer = ({
  chatId,
  isOpen,
  isModal,
  threadVersion,
  pendingQuote,
  onQuoteTaken,
  onClose,
  onOpenModule
}: ChatDrawerProps) => {
  const drawerReference = useDrawerFocus(isOpen, '.xwin-chat-toggle');
  useEscapeToClose(isOpen, onClose);
  return (
    <aside
      id="xchat"
      ref={drawerReference}
      className={`xchat ${isModal ? 'is-modal' : 'is-push'}`}
      tabIndex={-1}
      inert={!isOpen}
      aria-label="Course chat"
      {...(isModal ? { role: 'dialog', 'aria-modal': true } : { role: 'complementary' })}
    >
      <div className="xchat-inner">
        <header className="xchat-head">
          <span className="xchat-head-title">Chat</span>
          <button className="cpane-button" type="button" aria-label="Close the chat" title="Close" onClick={onClose}>
            <PaneIcon name="close" />
          </button>
        </header>
        <ChatDrawerThread
          key={threadVersion}
          chatId={chatId}
          quote={isOpen ? pendingQuote : null}
          onQuoteTaken={onQuoteTaken}
          onOpenModule={onOpenModule}
        />
      </div>
    </aside>
  );
};
