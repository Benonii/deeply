import { useAuiState } from '@assistant-ui/react';
import { useConvexAuth } from 'convex/react';

import { ChatLoading } from './ChatLoading';
import { ChatMissing } from './ChatMissing';
import { ChatThread } from './ChatThread';
import { SignedOutChat } from './SignedOutChat';
import { useActiveChatId, useChatRows } from './chatHooks';

export const ChatHome = () => {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const hasSwitchError = useAuiState((state) => state.threads.switchError !== undefined);
  const isThreadLoading = useAuiState((state) => state.thread.isLoading);
  const chatId = useActiveChatId();
  const { rowsByID } = useChatRows();
  if (isLoading) return <ChatLoading />;
  if (!isAuthenticated) return <SignedOutChat />;
  if (hasSwitchError) return <ChatMissing />;
  if (isThreadLoading) return <ChatLoading />;
  return <ChatThread requestId={(chatId ? rowsByID.get(chatId)?.requestId : null) ?? null} />;
};
