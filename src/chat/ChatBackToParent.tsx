import { Link } from '@farm.js/core/client';

import { PaneIcon } from './PaneIcon';
import { readChatSpotPath, requestChatSpotRestore } from './chatSpots';

import type { ChatListRow } from '../../convex/lib/types';

interface ChatBackToParentProps {
  parentRow: ChatListRow;
}

export const ChatBackToParent = ({ parentRow }: ChatBackToParentProps) => (
  <Link
    className="chat-head-back"
    href={readChatSpotPath(String(parentRow.id))}
    onClick={() => requestChatSpotRestore(String(parentRow.id))}
    aria-label={`Back to parent: ${parentRow.title}`}
    title="Back to parent"
  >
    <PaneIcon name="previous" />
    <span className="chat-head-back-title">{parentRow.title}</span>
  </Link>
);
