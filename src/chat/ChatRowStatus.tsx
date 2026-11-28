import { ChatRowProgressLine } from './ChatRowProgressLine';
import { useChatRows } from './chatHooks';

interface ChatRowStatusProps {
  chatId: string;
}

export const ChatRowStatus = ({ chatId }: ChatRowStatusProps) => {
  const { rowsByID } = useChatRows();
  const row = rowsByID.get(chatId);
  if (!row?.course) return null;
  return <ChatRowProgressLine course={row.course} courseId={row.courseId} />;
};
