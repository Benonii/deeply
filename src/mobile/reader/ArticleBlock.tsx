import { ArrowUpRight } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { useLesson } from '../../engine/lesson';
import { useColors } from '../colors';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { SegmentPicker } from '../components/SegmentPicker';
import { ICON_SIZE, ICON_STROKE } from '../sizes';

import type { ArticleCheckInOutcome } from '../../../convex/lib/types';
import type { ArticleBlockData } from '../../types';

const CHECK_IN_OPTIONS: { key: ArticleCheckInOutcome; label: string }[] = [
  { key: 'finished', label: 'Finished' },
  { key: 'partway', label: 'Partway' },
  { key: 'skip', label: 'Skip' }
];

interface ArticleBlockProps {
  block: ArticleBlockData;
  subjectID: string;
}

export const ArticleBlock = ({ block, subjectID }: ArticleBlockProps) => {
  const colors = useColors();
  const { recordActivity, activityBySubject } = useLesson();
  const [hasOpened, setHasOpened] = useState(false);
  const saved = activityBySubject.get(subjectID)?.detail;
  const savedOutcome = saved?.kind === 'articleCheckIn' ? saved.outcome : null;
  const openArticle = () => {
    setHasOpened(true);
    Linking.openURL(block.url).catch(() => {});
  };
  const checkIn = (outcome: ArticleCheckInOutcome) =>
    recordActivity({
      conceptId: block.conceptId,
      subjectId: subjectID,
      detail: { kind: 'articleCheckIn', outcome }
    });
  return (
    <Card>
      <Pressable accessibilityRole="link" onPress={openArticle} style={styles.article}>
        <View style={styles.words}>
          <AppText size="small" color={colors.muted}>
            {block.site}, {block.minutes} min read
          </AppText>
          <AppText weight="medium">{block.title}</AppText>
        </View>
        <ArrowUpRight size={ICON_SIZE} color={colors.muted} strokeWidth={ICON_STROKE} />
      </Pressable>
      {(hasOpened || savedOutcome !== null) && (
        <>
          <AppText size="small" color={colors.muted}>
            {savedOutcome === null ? 'How far did you get?' : 'Saved.'}
          </AppText>
          <SegmentPicker options={CHECK_IN_OPTIONS} chosen={savedOutcome ?? ''} onChoose={checkIn} />
        </>
      )}
    </Card>
  );
};

const styles = StyleSheet.create({
  article: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  words: { flex: 1, gap: 2 }
});
