import { anyApi } from 'convex/server';

import type { GenericThreadHistoryAdapter, MessageFormatAdapter } from '@assistant-ui/react';
import type { RemoteThreadListAdapter, ThreadHistoryAdapter } from '@assistant-ui/react';
import type { ConvexReactClient } from 'convex/react';
import type { ChatListRow, ChatWithMessages } from '../../convex/lib/types';
import type { ChatThreadMetadata, ChatTitleStream } from '../types';

const UNSUPPORTED_MESSAGE = 'Chats cannot be archived or deleted yet.';

function toThreadMetadata(chat: ChatListRow | ChatWithMessages['chat']): ChatThreadMetadata {
  return { status: 'regular', remoteId: chat.id, title: chat.title, lastMessageAt: new Date(chat.updatedAt) };
}

function readChat(client: ConvexReactClient, chatId: string): Promise<ChatWithMessages | null> {
  return client.query(anyApi.chats.get, { chatId });
}

function createEmptyTitleStream(): ChatTitleStream {
  return new ReadableStream({ start: (controller) => controller.close() });
}

function rejectUnsupported(): Promise<void> {
  return Promise.reject(new Error(UNSUPPORTED_MESSAGE));
}

export function createChatHistoryAdapter(
  client: ConvexReactClient,
  readChatId: () => string | undefined
): ThreadHistoryAdapter {
  const loadMessages = async () => {
    const chatId = readChatId();
    const saved = chatId ? await readChat(client, chatId) : null;
    return saved?.messages ?? [];
  };
  return {
    load: async () => ({ messages: [] }),
    append: async () => {},
    withFormat: <Message, StorageFormat extends Record<string, unknown>>(
      format: MessageFormatAdapter<Message, StorageFormat>
    ): GenericThreadHistoryAdapter<Message> => ({
      load: async () => {
        const messages = await loadMessages();
        return {
          messages: messages.map((message, index) =>
            format.decode({
              id: message.id,
              parent_id: messages[index - 1]?.id ?? null,
              format: format.format,
              content: {
                role: message.role,
                parts: message.parts,
                metadata: message.metadata
              } as unknown as StorageFormat
            })
          )
        };
      },
      append: async () => {}
    })
  };
}

export function createChatThreadListAdapter(
  client: ConvexReactClient,
  useAdapters: RemoteThreadListAdapter['unstable_useAdapters']
): RemoteThreadListAdapter {
  return {
    list: async () => {
      const rows: ChatListRow[] = await client.query(anyApi.chats.mine, {});
      return { threads: rows.map(toThreadMetadata) };
    },
    fetch: async (chatId) => {
      const saved = await readChat(client, chatId);
      if (!saved) throw new Error('That chat is not here.');
      return toThreadMetadata(saved.chat);
    },
    initialize: async () => {
      const chatId: string | null = await client.mutation(anyApi.chats.create, {});
      if (!chatId) throw new Error('Sign in to start a chat.');
      return { remoteId: chatId };
    },
    rename: (chatId, title) => client.mutation(anyApi.chats.rename, { chatId, title }),
    archive: rejectUnsupported,
    delete: rejectUnsupported,
    generateTitle: async () => createEmptyTitleStream(),
    unstable_useAdapters: useAdapters
  };
}
