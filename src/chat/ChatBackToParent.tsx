import { Link } from '@farm.js/core/client';

import { readChatPath } from '../lib/routes';
import { PaneIcon } from './PaneIcon';

import type { ChatListRow } from '../../convex/lib/types';

interface ChatBackToParentProps {
  parentRow: ChatListRow;
}

export const ChatBackToParent = ({ parentRow }: ChatBackToParentProps) => (
  <Link
    className="chat-head-back"
    href={readChatPath(String(parentRow.id))}
    aria-label={`Back to parent: ${parentRow.title}`}
    title="Back to parent"
  >
    <PaneIcon name="previous" />
    <span className="chat-head-back-title">{parentRow.title}</span>
  </Link>
);
