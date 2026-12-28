import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { readStatusLabel } from '../../chat/labels';
import { readChatPath } from '../../lib/routes';
import { useChatRows } from '../courseHooks';
import { CardNote } from './cards/CardNote';
import { PathLink } from './cards/PathLink';
import { useShownChat } from './chatContext';

import type { ChatListRow, SubCourseLineData } from '../../../convex/lib/types';

interface SubCourseLineProps {
  line: SubCourseLineData;
}

export const SubCourseLine = ({ line }: SubCourseLineProps) => {
  const { chatId } = useShownChat();
  const subCourses = useQuery(anyApi.subCourses.list, { chatId }) as ChatListRow[] | undefined;
  const { rows, rowsByID } = useChatRows();
  const row = subCourses?.find((candidate) => candidate.id === line.chatId) ?? rowsByID.get(line.chatId);
  const status = row?.course?.status;
  if (!row && subCourses && rows) return <CardNote text={`Sub-course removed: ${line.topic}`} />;
  if (status?.kind === 'ready')
    return <PathLink path={readChatPath(line.chatId)} label={`Sub-course: ${line.topic}`} />;
  if (status?.kind === 'failed')
    return <PathLink path={readChatPath(line.chatId)} label={`Sub-course failed: ${line.topic}`} />;
  const stage = status ? `, ${readStatusLabel(status).toLowerCase()}` : '';
  return <CardNote text={`Building sub-course: ${line.topic}${stage}`} />;
};
