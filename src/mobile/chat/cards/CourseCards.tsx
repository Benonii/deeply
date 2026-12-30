import { StyleSheet, View } from 'react-native';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { readChatPath } from '../../../lib/routes';
import { Skeleton } from '../../components/Skeleton';
import { CardNote } from './CardNote';
import { CourseCard } from './CourseCard';
import { PathLink } from './PathLink';

import type {
  CourseCardFilter,
  CourseCardView,
  CreateCourseRequestOutcome,
  ShowCoursesOutcome
} from '../../../../convex/lib/types';
import type { ToolCardProps } from '../../types';

const CARD_HEIGHT = 120;

const EMPTY_LINES: Record<CourseCardFilter, string> = {
  all: 'No courses yet. Ask for one here.',
  building: 'Nothing is being built right now. Ask for a course here.',
  ready: 'No finished courses yet. Ask for one here.'
};

export const LiveRequestCard = ({ requestId }: { requestId: string }) => {
  const card = useQuery(anyApi.courseCards.myRequest, { requestId }) as CourseCardView | null | undefined;
  if (card === undefined) return <Skeleton height={CARD_HEIGHT} />;
  if (card === null) return <CardNote text="That request is no longer there." />;
  return <CourseCard card={card} />;
};

export const CourseRequestCard = ({ output }: ToolCardProps<CreateCourseRequestOutcome>) => {
  if (!output) return <Skeleton height={CARD_HEIGHT} />;
  if (output.kind === 'rejected') return <CardNote text={output.problem} />;
  return (
    <View style={styles.cards}>
      {output.isInNewChat && <PathLink path={readChatPath(output.chatId)} label="Open the chat of this course" />}
      <LiveRequestCard requestId={output.requestId} />
    </View>
  );
};

const CourseCardList = ({ filter }: { filter: CourseCardFilter }) => {
  const cards = useQuery(anyApi.courseCards.mine, { filter }) as CourseCardView[] | undefined;
  if (cards === undefined) return <Skeleton height={CARD_HEIGHT} />;
  if (cards.length === 0) return <CardNote text={EMPTY_LINES[filter]} />;
  return (
    <View style={styles.cards}>
      {cards.map((card) => (
        <CourseCard key={card.key} card={card} />
      ))}
    </View>
  );
};

export const CoursesCard = ({ output }: ToolCardProps<ShowCoursesOutcome>) =>
  output ? <CourseCardList filter={output.filter} /> : <Skeleton height={CARD_HEIGHT} />;

const styles = StyleSheet.create({ cards: { gap: 10 } });
