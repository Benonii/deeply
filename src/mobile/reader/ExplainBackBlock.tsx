import { StyleSheet, View } from 'react-native';

import { readSavedExplainBack, readStatusLabel } from '../../engine/explainBackStatus';
import { useLesson } from '../../engine/lesson';
import { useColors } from '../colors';
import { AppButton } from '../components/AppButton';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { ResultMark } from '../components/ResultMark';
import { RichText } from '../components/RichText';
import { useReaderActions } from './readerActions';

import type { ExplainBackBlockData } from '../../types';

interface ExplainBackBlockProps {
  block: ExplainBackBlockData;
  subjectID: string;
}

export const ExplainBackBlock = ({ block, subjectID }: ExplainBackBlockProps) => {
  const colors = useColors();
  const { activityBySubject } = useLesson();
  const { answerInChat } = useReaderActions();
  const { savedAnswer, grade, metCount } = readSavedExplainBack(activityBySubject.get(subjectID));
  const statusLabel = readStatusLabel({ isMarking: false, isSaved: savedAnswer !== null, grade, metCount });
  return (
    <Card>
      <AppText size="small" weight="medium" color={colors.muted}>
        Explain it back
      </AppText>
      <RichText text={block.prompt} weight="medium" />
      {statusLabel !== '' && (
        <AppText size="small" color={colors.muted}>
          {statusLabel}
        </AppText>
      )}
      {grade?.points.map((point) => (
        <View key={point.note} style={styles.point}>
          <ResultMark isRight={point.isMet} />
          <AppText size="small" color={colors.inkSoft} style={styles.note}>
            {point.note}
          </AppText>
        </View>
      ))}
      <AppButton label={savedAnswer ? 'Answer again' : 'Answer in the chat'} onPress={() => answerInChat(subjectID)} />
    </Card>
  );
};

const styles = StyleSheet.create({ point: { flexDirection: 'row', gap: 10 }, note: { flex: 1 } });
