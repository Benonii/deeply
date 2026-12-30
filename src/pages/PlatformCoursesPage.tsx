'use client';

import { ClientOnly } from '../components/ClientOnly';
import { ChatShell } from '../chat/ChatShell';
import { CoursesPage } from '../courses/CoursesPage';

export const PlatformCoursesPage = () => (
  <ClientOnly>
    <ChatShell routeChatId={undefined} page={{ title: 'Courses', content: <CoursesPage /> }} />
  </ClientOnly>
);
