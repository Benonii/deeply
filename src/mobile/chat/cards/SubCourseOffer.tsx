import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigate } from '@farm.js/native';
import { useMutation } from 'convex/react';
import { anyApi } from 'convex/server';

import { TOPIC_MAX_LENGTH, TOPIC_MIN_LENGTH } from '../../../../convex/lib/courseRequests';
import { readAnchorLabel, readStartProblem, START_FAILED_MESSAGE } from '../../../chat/subCourseProposal';
import { readChatPath } from '../../../lib/routes';
import { AppButton } from '../../components/AppButton';
import { AppField } from '../../components/AppField';
import { Card } from '../../components/Card';
import { CardKicker } from './CardKicker';
import { CardNote } from './CardNote';

import type { StartSubCourseOutcome, SubCourseProposal } from '../../../../convex/lib/types';
import type { SubCourseDecision, SubCourseStartState } from '../../../types';

interface SubCourseOfferProps {
  parentChatId: string;
  proposal: SubCourseProposal;
  onDecided: (decision: SubCourseDecision) => void;
}

export const SubCourseOffer = ({ parentChatId, proposal, onDecided }: SubCourseOfferProps) => {
  const navigate = useNavigate();
  const startSubCourse = useMutation(anyApi.subCourses.start);
  const [topic, setTopic] = useState(proposal.topic);
  const [startState, setStartState] = useState<SubCourseStartState>({ kind: 'idle' });
  const isStarting = startState.kind === 'starting';
  const start = async () => {
    setStartState({ kind: 'starting' });
    try {
      const goal = proposal.goal ? { goal: proposal.goal } : {};
      const outcome = (await startSubCourse({
        parentChatId,
        topic,
        ...goal,
        anchor: proposal.anchor
      })) as StartSubCourseOutcome;
      if (outcome.kind !== 'started') return setStartState({ kind: 'problem', message: readStartProblem(outcome) });
      onDecided({ kind: 'started', chatId: outcome.chatId });
      navigate(readChatPath(outcome.chatId));
    } catch {
      setStartState({ kind: 'problem', message: START_FAILED_MESSAGE });
    }
  };
  return (
    <Card>
      <CardKicker text="Go deeper" />
      <AppField label="Sub-course topic" value={topic} maxLength={TOPIC_MAX_LENGTH} onChangeText={setTopic} />
      <CardNote text={`Assumes you know ${proposal.parentCourseTitle}, through ${readAnchorLabel(proposal)}.`} />
      {startState.kind === 'problem' && <CardNote isProblem text={startState.message} />}
      <View style={styles.actions}>
        <AppButton label="Cancel" isDisabled={isStarting} onPress={() => onDecided({ kind: 'cancelled' })} />
        <AppButton
          isPrimary
          label={isStarting ? 'Starting' : 'Start sub-course'}
          isDisabled={isStarting || topic.trim().length < TOPIC_MIN_LENGTH}
          onPress={() => void start()}
        />
      </View>
    </Card>
  );
};

const styles = StyleSheet.create({ actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 } });
