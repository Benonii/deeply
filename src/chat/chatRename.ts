import { NEW_CHAT_TITLE, readChatTitle } from '../../convex/lib/chats';

import type { ChatRename } from '../types';

export const EMPTY_NAME_PROBLEM = 'Type a name for this chat.';

export const RESERVED_NAME_PROBLEM = `“${NEW_CHAT_TITLE}” is what chats without a name are called. Type a different one.`;

export const OFFLINE_PROBLEM = 'You are offline. Save the name once you are back online.';

export const SAVE_WAITING_PROBLEM = 'You are offline. The name is saved once you are back online.';

export const SAVE_FAILED_PROBLEM = 'The name was not saved. Try again.';

export function readChatRename(typedName: string, currentTitle: string): ChatRename {
  if (!typedName.trim()) return { kind: 'rejected', problem: EMPTY_NAME_PROBLEM };
  const title = readChatTitle(typedName);
  if (title === currentTitle) return { kind: 'unchanged' };
  if (title === NEW_CHAT_TITLE) return { kind: 'rejected', problem: RESERVED_NAME_PROBLEM };
  return { kind: 'changed', title };
}
