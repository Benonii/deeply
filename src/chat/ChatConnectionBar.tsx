import { useEffect, useState } from 'react';
import { useConvexConnectionState } from 'convex/react';

import { ShimmerText } from '../components/ai/ShimmerText';
import '../components/ai/ai.css';

const SHOW_AFTER_MS = 2000;

function useIsConnectionLost(): boolean {
  const { hasEverConnected, isWebSocketConnected } = useConvexConnectionState();
  const isLost = hasEverConnected && !isWebSocketConnected;
  const [isShown, setIsShown] = useState(false);
  useEffect(() => {
    if (!isLost) return setIsShown(false);
    const timer = setTimeout(() => setIsShown(true), SHOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [isLost]);
  return isShown;
}

export const ChatConnectionBar = () => {
  const isConnectionLost = useIsConnectionLost();
  if (!isConnectionLost) return null;
  return (
    <div className="chat-replying">
      <div className="chat-replying-pill chat-offline-pill" role="status">
        <span className="chat-offline-dot" aria-hidden />
        <ShimmerText text="Offline. Reconnecting…" />
      </div>
    </div>
  );
};
