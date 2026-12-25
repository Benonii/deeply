import { useState } from 'react';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';
import { Link } from '@farm.js/core/client';

import { readChatTitle } from '../../convex/lib/chats';
import { readChatPath } from '../lib/routes';
import { CourseCardSkeleton } from './CourseCardSkeleton';
import { SubCourseConfirm } from './SubCourseConfirm';
import { SubCourseMatch } from './SubCourseMatch';
import { useActiveChatId } from './chatHooks';
import { readSubCourseDecision, saveSubCourseDecision } from './subCourseStore';

import type { ToolCallMessagePartProps } from '@assistant-ui/react';
import type { ProposeSubCourseOutcome, SubCourseListRow } from '../../convex/lib/types';
import type { SubCourseDecision } from '../types';

function findStartedChatId(subCourses: SubCourseListRow[] | undefined, topic: string): string | null {
  const title = readChatTitle(topic);
  return subCourses?.find((row) => readChatTitle(row.topic) === title)?.id ?? null;
}

export const SubCourseToolCard = ({
  toolCallId,
  result,
  status
}: ToolCallMessagePartProps<unknown, ProposeSubCourseOutcome>) => {
  const chatId = useActiveChatId();
  const [decision, setDecision] = useState<SubCourseDecision | null>(() => readSubCourseDecision(toolCallId));
  const [isWantedAnyway, setIsWantedAnyway] = useState(false);
  const subCourses = useQuery(anyApi.subCourses.list, chatId ? { chatId } : 'skip') as SubCourseListRow[] | undefined;
  if (status.type === 'incomplete') return <p className="chat-note">That sub-course could not be offered.</p>;
  if (!result || !chatId || (subCourses === undefined && !decision)) return <CourseCardSkeleton />;
  if (result.kind === 'rejected') return <p className="chat-note">{result.problem}</p>;
  const proposal = result.kind === 'covered' ? result.proposal : result;
  const decide = (next: SubCourseDecision) => {
    saveSubCourseDecision(toolCallId, next);
    setDecision(next);
  };
  if (decision?.kind === 'cancelled') return <p className="chat-note">Sub-course not started.</p>;
  const startedChatId = decision?.kind === 'started' ? decision.chatId : findStartedChatId(subCourses, proposal.topic);
  if (startedChatId) {
    return (
      <p className="chat-note">
        Sub-course started: <Link href={readChatPath(startedChatId)}>{proposal.topic}</Link>
      </p>
    );
  }
  if (result.kind === 'covered' && !isWantedAnyway)
    return <SubCourseMatch match={result.match} onStartAnyway={() => setIsWantedAnyway(true)} />;
  return (
    <>
      {result.kind === 'proposed' && result.otherCourses === 'noMatch' && (
        <p className="chat-note">No match in your other courses.</p>
      )}
      <SubCourseConfirm
        parentChatId={chatId}
        proposal={proposal}
        onCancel={() => decide({ kind: 'cancelled' })}
        onStarted={(newChatId) => decide({ kind: 'started', chatId: newChatId })}
      />
    </>
  );
};
