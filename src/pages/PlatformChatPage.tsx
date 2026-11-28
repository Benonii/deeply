'use client';

import { ClientOnly } from '../components/ClientOnly';
import { ChatHome } from '../chat/ChatHome';
import { PlatformScreen } from '../platform/Shell';

import type { ChatRouteParams } from '../types';

interface PlatformChatPageProps {
  params?: ChatRouteParams;
}

export const PlatformChatPage = ({ params }: PlatformChatPageProps) => (
  <ClientOnly>
    <PlatformScreen>
      <ChatHome chatId={params?.id} />
    </PlatformScreen>
  </ClientOnly>
);
