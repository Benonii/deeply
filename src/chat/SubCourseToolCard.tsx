import { useState } from 'react';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';
import { Link } from '@farm.js/core/client';

import { readChatTitle } from '../../convex/lib/chats';
import { readChatPath } from '../lib/routes';
import { CourseCardSkeleton } from './CourseCardSkeleton';
import { SubCourseConfirm } from './SubCourseConfirm';
import { useActiveChatId } from './chatHooks';
import { readSubCourseDecision, saveSubCourseDecision } from './subCourseStore';

import type { ToolCallMessagePartProps } from '@assistant-ui/react';
import type { ChatListRow, ProposeSubCourseOutcome } from '../../convex/lib/types';
import type { SubCourseDecision } from '../types';

function findStartedChatId(subCourses: ChatListRow[] | undefined, topic: string): string | null {
  const title = readChatTitle(topic);
  return subCourses?.find((row) => row.title === title)?.id ?? null;
}

export const SubCourseToolCard = ({
  toolCallId,
  result,
  status
}: ToolCallMessagePartProps<unknown, ProposeSubCourseOutcome>) => {
  const chatId = useActiveChatId();
  const [decision, setDecision] = useState<SubCourseDecision | null>(() => readSubCourseDecision(toolCallId));
  const subCourses = useQuery(anyApi.subCourses.list, chatId ? { chatId } : 'skip') as ChatListRow[] | undefined;
  if (status.type === 'incomplete') return <p className="chat-note">That sub-course could not be offered.</p>;
  if (!result || !chatId || (subCourses === undefined && !decision)) return <CourseCardSkeleton />;
  if (result.kind === 'rejected') return <p className="chat-note">{result.problem}</p>;
  if (result.kind === 'covered') {
    return (
      <p className="chat-note">
        Already in <Link href={result.link}>{result.courseTitle}</Link>, module {result.moduleNumber}:{' '}
        {result.moduleTitle}
      </p>
    );
  }
  const decide = (next: SubCourseDecision) => {
    saveSubCourseDecision(toolCallId, next);
    setDecision(next);
  };
  if (decision?.kind === 'cancelled') return <p className="chat-note">Sub-course not started.</p>;
  const startedChatId = decision?.kind === 'started' ? decision.chatId : findStartedChatId(subCourses, result.topic);
  if (startedChatId) {
    return (
      <p className="chat-note">
        Sub-course started: <Link href={readChatPath(startedChatId)}>{result.topic}</Link>
      </p>
    );
  }
  return (
    <SubCourseConfirm
      parentChatId={chatId}
      proposal={result}
      onCancel={() => decide({ kind: 'cancelled' })}
      onStarted={(newChatId) => decide({ kind: 'started', chatId: newChatId })}
    />
  );
};
