import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { ChatCourseBrief } from './ChatCourseBrief';
import { CourseCard } from './CourseCard';
import { CourseCardSkeleton } from './CourseCardSkeleton';
import { usePaneControl } from './paneControl';
import { isCardForChat, isCourseReady } from './paneParams';

import type { CourseCardView } from '../../convex/lib/types';

interface LiveRequestCardProps {
  requestId: string;
}

export const LiveRequestCard = ({ requestId }: LiveRequestCardProps) => {
  const card = useQuery(anyApi.courseCards.myRequest, { requestId }) as CourseCardView | null | undefined;
  const { activeRow } = usePaneControl();
  if (card === undefined) return <CourseCardSkeleton />;
  if (card === null) return <p className="chat-note">That request is no longer there.</p>;
  const isThisChatsReadyCourse =
    card.status.kind === 'ready' &&
    activeRow !== undefined &&
    isCardForChat(card, activeRow) &&
    isCourseReady(activeRow);
  if (isThisChatsReadyCourse) return <ChatCourseBrief row={activeRow} />;
  return <CourseCard card={card} />;
};
