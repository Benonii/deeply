'use client';

import { ClientOnly } from '../components/ClientOnly';
import { ChatShell } from '../chat/ChatShell';

export const PlatformAccountPage = () => (
  <ClientOnly>
    <ChatShell routeChatId={undefined} />
  </ClientOnly>
);
