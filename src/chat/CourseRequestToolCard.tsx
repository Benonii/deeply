import { CourseCardSkeleton } from './CourseCardSkeleton';
import { LiveRequestCard } from './LiveRequestCard';
import { NewChatNote } from './NewChatNote';

import type { ToolCallMessagePartProps } from '@assistant-ui/react';
import type { CreateCourseRequestOutcome } from '../../convex/lib/types';

export const CourseRequestToolCard = ({
  result,
  status
}: ToolCallMessagePartProps<unknown, CreateCourseRequestOutcome>) => {
  if (status.type === 'incomplete') return <p className="chat-note">That request could not be recorded.</p>;
  if (!result) return <CourseCardSkeleton />;
  if (result.kind === 'rejected') return <p className="chat-note">{result.problem}</p>;
  return (
    <>
      {result.isInNewChat && <NewChatNote chatId={result.chatId} />}
      <LiveRequestCard requestId={result.requestId} />
    </>
  );
};
