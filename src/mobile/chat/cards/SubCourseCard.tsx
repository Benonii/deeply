import { useState } from 'react';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { readChatTitle } from '../../../../convex/lib/chats';
import { readSubCourseDecision, saveSubCourseDecision } from '../../../chat/subCourseStore';
import { readChatPath } from '../../../lib/routes';
import { AppButton } from '../../components/AppButton';
import { Card } from '../../components/Card';
import { Skeleton } from '../../components/Skeleton';
import { useShownChat } from '../chatContext';
import { CardNote } from './CardNote';
import { PathLink } from './PathLink';
import { SubCourseOffer } from './SubCourseOffer';

import type { ProposeSubCourseOutcome, SubCourseListRow } from '../../../../convex/lib/types';
import type { SubCourseDecision } from '../../../types';
import type { ToolCardProps } from '../../types';

function findStartedChatId(subCourses: SubCourseListRow[], topic: string): string | null {
  const title = readChatTitle(topic);
  return subCourses.find((row) => readChatTitle(row.topic) === title)?.id ?? null;
}

export const SubCourseCard = ({ toolCallId, output }: ToolCardProps<ProposeSubCourseOutcome>) => {
  const { chatId } = useShownChat();
  const [decision, setDecision] = useState(() => readSubCourseDecision(toolCallId));
  const [isWantedAnyway, setIsWantedAnyway] = useState(false);
  const subCourses = useQuery(anyApi.subCourses.list, { chatId }) as SubCourseListRow[] | undefined;
  if (!output || !subCourses) return <Skeleton height={100} />;
  if (output.kind === 'rejected') return <CardNote text={output.problem} />;
  if (decision?.kind === 'cancelled') return <CardNote text="Sub-course not started." />;
  const proposal = output.kind === 'covered' ? output.proposal : output;
  const startedChatId = decision?.kind === 'started' ? decision.chatId : findStartedChatId(subCourses, proposal.topic);
  if (startedChatId)
    return <PathLink path={readChatPath(startedChatId)} label={`Sub-course started: ${proposal.topic}`} />;
  if (output.kind === 'covered' && !isWantedAnyway)
    return (
      <Card>
        <CardNote text={`${output.match.courseTitle} already mentions this.`} />
        <PathLink path={output.match.link} label={`Open ${output.match.title}`} />
        <AppButton label="Offer a sub-course anyway" onPress={() => setIsWantedAnyway(true)} />
      </Card>
    );
  const decide = (nextDecision: SubCourseDecision) => {
    saveSubCourseDecision(toolCallId, nextDecision);
    setDecision(nextDecision);
  };
  return <SubCourseOffer parentChatId={chatId} proposal={proposal} onDecided={decide} />;
};
