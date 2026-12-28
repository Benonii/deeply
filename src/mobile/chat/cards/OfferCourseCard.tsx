import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMutation } from 'convex/react';
import { anyApi } from 'convex/server';

import { readCourseOfferDecision, saveCourseOfferDecision } from '../../../chat/offerDecisions';
import { readChatPath } from '../../../lib/routes';
import { useColors } from '../../colors';
import { AppButton } from '../../components/AppButton';
import { AppText } from '../../components/AppText';
import { Card } from '../../components/Card';
import { Skeleton } from '../../components/Skeleton';
import { useShownChat } from '../chatContext';
import { CardKicker } from './CardKicker';
import { CardNote } from './CardNote';
import { LiveRequestCard } from './CourseCards';
import { PathLink } from './PathLink';

import type { OfferCourseOutcome, StartOfferedCourseOutcome } from '../../../../convex/lib/types';
import type { CourseOfferDecision } from '../../../types';
import type { ToolCardProps } from '../../types';

type OfferedCourse = Extract<OfferCourseOutcome, { kind: 'offered' }>;

interface CourseOfferProps {
  offer: OfferedCourse;
  onDecided: (decision: CourseOfferDecision) => void;
}

const START_FAILED_MESSAGE = 'The course could not be started. Try again.';

const CourseOffer = ({ offer, onDecided }: CourseOfferProps) => {
  const colors = useColors();
  const { chatId } = useShownChat();
  const startOffered = useMutation(anyApi.courseRequests.startOffered);
  const [isStarting, setIsStarting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const start = async () => {
    setIsStarting(true);
    setProblem(null);
    try {
      const goal = offer.goal ? { goal: offer.goal } : {};
      const outcome = (await startOffered({ chatId, topic: offer.topic, ...goal })) as StartOfferedCourseOutcome;
      if (outcome.kind !== 'rejected') return onDecided({ ...outcome, kind: 'started' });
      setProblem(outcome.problem);
    } catch {
      setProblem(START_FAILED_MESSAGE);
    }
    setIsStarting(false);
  };
  return (
    <Card>
      <CardKicker text="Course" />
      <AppText weight="medium">{offer.topic}</AppText>
      {!!offer.goal && (
        <AppText size="small" color={colors.inkSoft}>
          {offer.goal}
        </AppText>
      )}
      {!!problem && <CardNote isProblem text={problem} />}
      <View style={styles.actions}>
        <AppButton label="Not now" isDisabled={isStarting} onPress={() => onDecided({ kind: 'declined' })} />
        <AppButton
          isPrimary
          label={isStarting ? 'Starting' : 'Build course'}
          isDisabled={isStarting}
          onPress={() => void start()}
        />
      </View>
    </Card>
  );
};

export const OfferCourseCard = ({ toolCallId, output }: ToolCardProps<OfferCourseOutcome>) => {
  const { chatId, row } = useShownChat();
  const offerId = `${chatId}:${toolCallId}`;
  const [decision, setDecision] = useState(() => readCourseOfferDecision(offerId));
  if (!output) return <Skeleton height={100} />;
  if (output.kind === 'rejected') return <CardNote text={output.problem} />;
  if (decision?.kind === 'declined') return <CardNote text="Course not started." />;
  if (decision?.kind === 'started')
    return (
      <>
        {decision.isInNewChat && <PathLink path={readChatPath(decision.chatId)} label="Open the chat of this course" />}
        <LiveRequestCard requestId={decision.requestId} />
      </>
    );
  if (row?.requestId) return <LiveRequestCard requestId={row.requestId} />;
  const decide = (nextDecision: CourseOfferDecision) => {
    saveCourseOfferDecision(offerId, nextDecision);
    setDecision(nextDecision);
  };
  return <CourseOffer offer={output} onDecided={decide} />;
};

const styles = StyleSheet.create({ actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 } });
