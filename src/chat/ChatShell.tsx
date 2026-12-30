import { ChatCrashed } from './ChatCrashed';
import { ChatOffline } from './ChatOffline';
import { ChatWorkspace } from './ChatWorkspace';
import { ShortcutTips } from '../components/ShortcutTips';
import { ShortcutsHelp } from '../components/ShortcutsHelp';
import { CodeDrawer } from '../engine/CodeDrawer';
import { Toaster } from '../engine/kit';
import { DEEPLY_BRAND } from '../engine/theme';
import { useConvexClient } from '../platform/convexClient';
import { ErrorBoundary } from '../platform/ErrorBoundary';
import { PlatformScreen } from '../platform/Shell';
import { Themed } from '../platform/Themed';
import { SettingsDialog } from '../settings/SettingsDialog';
import type { ChatPage } from '../types';
import './chat.css';
import './pane.css';
import './learning.css';
import './learningCards.css';
import './subCourses.css';
import './tableCard.css';

interface ChatShellProps {
  routeChatId: string | undefined;
  page?: ChatPage;
}

export const ChatShell = ({ routeChatId, page }: ChatShellProps) => {
  const client = useConvexClient();
  if (!client) {
    return (
      <PlatformScreen>
        <ChatOffline />
      </PlatformScreen>
    );
  }
  return (
    <Themed brand={DEEPLY_BRAND}>
      <ErrorBoundary
        resetKey={routeChatId}
        fallback={
          <PlatformScreen>
            <ChatCrashed />
          </PlatformScreen>
        }
      >
        <ChatWorkspace routeChatId={routeChatId} page={page} />
      </ErrorBoundary>
      <SettingsDialog />
      <CodeDrawer />
      <ShortcutsHelp />
      <ShortcutTips />
      <Toaster />
    </Themed>
  );
};
