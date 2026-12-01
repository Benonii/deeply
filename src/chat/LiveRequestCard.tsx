import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { CourseCard } from './CourseCard';
import { CourseCardSkeleton } from './CourseCardSkeleton';

import type { CourseCardView } from '../../convex/lib/types';

interface LiveRequestCardProps {
  requestId: string;
}

export const LiveRequestCard = ({ requestId }: LiveRequestCardProps) => {
  const card = useQuery(anyApi.courseCards.myRequest, { requestId }) as CourseCardView | null | undefined;
  if (card === undefined) return <CourseCardSkeleton />;
  if (card === null) return <p className="chat-note">That request is no longer there.</p>;
  if (card.status.kind === 'ready') return null;
  return <CourseCard card={card} />;
};
