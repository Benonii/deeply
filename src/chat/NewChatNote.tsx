import { Link } from '@farm.js/core/client';

import { readChatPath } from '../lib/routes';

interface NewChatNoteProps {
  chatId: string;
}

export const NewChatNote = ({ chatId }: NewChatNoteProps) => (
  <p className="chat-note">
    This chat already has a course, so this one has its own chat. <Link href={readChatPath(chatId)}>Open it</Link>
  </p>
);
