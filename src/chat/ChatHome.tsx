import { useConvexAuth } from 'convex/react';

import { useConvexClient } from '../platform/convexClient';
import { ChatLoading } from './ChatLoading';
import { ChatOffline } from './ChatOffline';
import { ChatSession } from './ChatSession';
import { SavedChat } from './SavedChat';
import { SignedOutChat } from './SignedOutChat';
import './chat.css';

interface ChatHomeProps {
  chatId?: string;
}

const ChatSurface = ({ chatId }: ChatHomeProps) => {
  const { isLoading, isAuthenticated } = useConvexAuth();
  if (isLoading) return <ChatLoading />;
  if (!isAuthenticated) return <SignedOutChat />;
  if (chatId) return <SavedChat key={chatId} chatId={chatId} />;
  return <ChatSession chatId={null} requestId={null} savedMessages={[]} />;
};

export const ChatHome = ({ chatId }: ChatHomeProps) => {
  const client = useConvexClient();
  if (!client) return <ChatOffline />;
  return <ChatSurface chatId={chatId} />;
};
