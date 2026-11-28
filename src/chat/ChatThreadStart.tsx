import { ChatWelcome } from './ChatWelcome';
import { LiveRequestCard } from './LiveRequestCard';

interface ChatThreadStartProps {
  requestId: string | null;
}

export const ChatThreadStart = ({ requestId }: ChatThreadStartProps) => {
  if (!requestId) return <ChatWelcome />;
  return (
    <div className="chat-row chat-row-assistant">
      <div className="chat-reply">
        <LiveRequestCard requestId={requestId} />
      </div>
    </div>
  );
};
