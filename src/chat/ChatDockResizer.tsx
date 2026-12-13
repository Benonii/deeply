import type { useDockWidth } from './dockWidthHooks';

interface ChatDockResizerProps {
  dockWidth: number | null;
  handlers: ReturnType<typeof useDockWidth>['resizerHandlers'];
}

export const ChatDockResizer = ({ dockWidth, handlers }: ChatDockResizerProps) => (
  <hr
    className="chat-dock-resizer"
    aria-orientation="vertical"
    aria-label="Resize the chat"
    aria-valuenow={dockWidth ?? undefined}
    tabIndex={0}
    {...handlers}
  />
);
