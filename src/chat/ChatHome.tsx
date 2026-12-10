import { useAuiState } from '@assistant-ui/react';
import { useConvexAuth } from 'convex/react';

import { ChatLoading } from './ChatLoading';
import { ChatMissing } from './ChatMissing';
import { ChatThread } from './ChatThread';
import { HomeLoading } from './HomeLoading';
import { SignedOutChat } from './SignedOutChat';
import { useActiveChatId, useChatRows } from './chatHooks';

interface ChatHomeProps {
  isHome?: boolean;
}

export const ChatHome = ({ isHome = false }: ChatHomeProps) => {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const hasSwitchError = useAuiState((state) => state.threads.switchError !== undefined);
  const isThreadLoading = useAuiState((state) => state.thread.isLoading);
  const chatId = useActiveChatId();
  const { rowsByID } = useChatRows();
  const loadingScreen = isHome ? <HomeLoading /> : <ChatLoading />;
  if (isLoading) return loadingScreen;
  if (!isAuthenticated) return <SignedOutChat />;
  if (hasSwitchError) return <ChatMissing />;
  if (isThreadLoading) return loadingScreen;
  return <ChatThread row={chatId ? rowsByID.get(chatId) : undefined} />;
};
