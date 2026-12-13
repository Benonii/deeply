import { ChatCrashed } from './ChatCrashed';
import { ChatOffline } from './ChatOffline';
import { ChatWorkspace } from './ChatWorkspace';
import { CodeDrawer } from '../engine/CodeDrawer';
import { Toaster } from '../engine/kit';
import { DEEPLY_BRAND } from '../engine/theme';
import { useConvexClient } from '../platform/convexClient';
import { ErrorBoundary } from '../platform/ErrorBoundary';
import { PlatformScreen, Themed } from '../platform/Shell';
import { SettingsDialog } from '../settings/SettingsDialog';
import './chat.css';
import './pane.css';
import './learning.css';
import './learningCards.css';
import './subCourses.css';

interface ChatShellProps {
  routeChatId: string | undefined;
}

export const ChatShell = ({ routeChatId }: ChatShellProps) => {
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
        <ChatWorkspace routeChatId={routeChatId} />
      </ErrorBoundary>
      <SettingsDialog />
      <CodeDrawer />
      <Toaster />
    </Themed>
  );
};
