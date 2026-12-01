'use client';

import { ClientOnly } from '../components/ClientOnly';
import { AccountPage } from '../account/AccountPage';
import { ChatShell } from '../chat/ChatShell';

export const PlatformAccountPage = () => (
  <ClientOnly>
    <ChatShell routeChatId={undefined} page={{ title: 'Account', content: <AccountPage /> }} />
  </ClientOnly>
);
