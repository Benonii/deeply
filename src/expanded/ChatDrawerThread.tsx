import { useMemo } from 'react';
import { AssistantRuntimeProvider, AuiConfig, Suggestions } from '@assistant-ui/react';

import { ChatHome } from '../chat/ChatHome';
import { useChatRows } from '../chat/chatHooks';
import { useChatListRuntime } from '../chat/chatRuntime';
import { CHAT_SUGGESTIONS } from '../chat/layout';
import { PaneControlContext } from '../chat/paneControl';
import { formatPaneModuleParameter } from '../chat/paneParams';
import { DrawerQuote } from './DrawerQuote';

import type { ChatQuoteData } from '../../convex/lib/types';
import type { PaneSectionRequest } from '../types';

interface ChatDrawerThreadProps {
  chatId: string;
  quote: ChatQuoteData | null;
  onQuoteTaken: () => void;
  onOpenModule: (moduleParameter: string | undefined) => void;
}

const keepChatId = () => {};

export const ChatDrawerThread = ({ chatId, quote, onQuoteTaken, onOpenModule }: ChatDrawerThreadProps) => {
  const runtime = useChatListRuntime(chatId, keepChatId);
  const config = useMemo(() => AuiConfig({ suggestions: Suggestions(CHAT_SUGGESTIONS) }), []);
  const { rowsByID } = useChatRows();
  const activeRow = rowsByID.get(chatId);
  const paneControl = useMemo(
    () => ({
      activeRow,
      openPane: (moduleParameter?: string) => onOpenModule(moduleParameter),
      openSection: ({ moduleNumber }: PaneSectionRequest) => onOpenModule(formatPaneModuleParameter(moduleNumber - 1)),
      isPaneOpen: false,
      isPaneSplit: false,
      closePane: () => {},
      isChatDocked: true,
      toggleChatDock: () => {},
      showChatDock: () => {},
      openDiagram: null
    }),
    [activeRow, onOpenModule]
  );
  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      <PaneControlContext.Provider value={paneControl}>
        <div className="xchat-body">
          <ChatHome />
        </div>
        <DrawerQuote quote={quote} onTaken={onQuoteTaken} />
      </PaneControlContext.Provider>
    </AssistantRuntimeProvider>
  );
};
