import { createContext, useContext } from 'react';

import type { ChatListRow } from '../../../convex/lib/types';

interface ShownChat {
  chatId: string;
  row: ChatListRow | undefined;
}

export const ChatContext = createContext<ShownChat>({ chatId: '', row: undefined });

export function useShownChat() {
  return useContext(ChatContext);
}
