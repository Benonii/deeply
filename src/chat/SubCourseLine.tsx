import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';
import { Link } from '@farm.js/core/client';

import { readChatPath } from '../lib/routes';
import { useActiveChatId, useChatRows } from './chatHooks';
import { readStatusLabel } from './labels';

import type { DataMessagePartProps } from '@assistant-ui/react';
import type { ChatListRow, SubCourseLineData } from '../../convex/lib/types';

export const SubCourseLine = ({ data }: DataMessagePartProps<SubCourseLineData>) => {
  const chatId = useActiveChatId();
  const subCourses = useQuery(anyApi.subCourses.list, chatId ? { chatId } : 'skip') as ChatListRow[] | undefined;
  const { rows, rowsByID } = useChatRows();
  const row = subCourses?.find((candidate) => candidate.id === data.chatId) ?? rowsByID.get(data.chatId);
  const isLoading = subCourses === undefined || rows === undefined;
  const status = row?.course?.status ?? null;
  const link = <Link href={readChatPath(data.chatId)}>{data.topic}</Link>;
  if (!row && !isLoading) return <p className="subcourse-line is-gone">Sub-course removed: {data.topic}</p>;
  if (status?.kind === 'ready') return <p className="subcourse-line is-ready">Sub-course: {link}</p>;
  if (status?.kind === 'failed') return <p className="subcourse-line is-failed">Sub-course failed: {link}</p>;
  return (
    <p className="subcourse-line is-building" aria-live="polite">
      <span className="ccard-live" aria-hidden />
      Building sub-course: {data.topic}
      {status?.kind === 'building' && <span className="subcourse-line-stage">{readStatusLabel(status)}</span>}
    </p>
  );
};
