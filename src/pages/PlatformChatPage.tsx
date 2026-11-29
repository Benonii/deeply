'use client';

import { ClientOnly } from '../components/ClientOnly';
import { ChatShell } from '../chat/ChatShell';

import type { ChatRouteParameters } from '../types';

interface PlatformChatPageProps {
  params?: ChatRouteParameters;
}

export const PlatformChatPage = ({ params }: PlatformChatPageProps) => (
  <ClientOnly>
    <ChatShell routeChatId={params?.id} />
  </ClientOnly>
);
