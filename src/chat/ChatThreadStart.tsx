import { ChatCourseStartCard } from './ChatCourseStartCard';
import { ChatWelcome } from './ChatWelcome';
import { LiveRequestCard } from './LiveRequestCard';

import type { ChatListRow } from '../../convex/lib/types';

interface ChatThreadStartProps {
  row: ChatListRow | undefined;
}

export const ChatThreadStart = ({ row }: ChatThreadStartProps) => {
  if (!row?.requestId && !row?.course) return <ChatWelcome />;
  return (
    <div className="chat-row chat-row-assistant">
      <div className="chat-reply">
        {row.requestId ? <LiveRequestCard requestId={row.requestId} /> : <ChatCourseStartCard row={row} />}
      </div>
    </div>
  );
};
