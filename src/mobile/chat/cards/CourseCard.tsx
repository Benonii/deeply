import { StyleSheet, View } from 'react-native';
import { useNavigate } from '@farm.js/native';

import { readPickupText } from '../../../chat/coursePickup';
import { readModulesWritingProgress, readStageProgress, readStatusLabel, TOTAL_STAGES } from '../../../chat/labels';
import { useColors } from '../../colors';
import { AppButton } from '../../components/AppButton';
import { AppText } from '../../components/AppText';
import { Card } from '../../components/Card';
import { ProgressBar } from '../../components/ProgressBar';
import { CardKicker } from './CardKicker';
import { CardNote } from './CardNote';

import type { CourseCardView } from '../../../../convex/lib/types';

interface CourseCardProps {
  card: CourseCardView;
}

type BuildingCardStatus = Extract<CourseCardView['status'], { kind: 'building' }>;

const BuildProgress = ({ card, status }: CourseCardProps & { status: BuildingCardStatus }) => {
  const modulesWriting = readModulesWritingProgress(status.stage, card.modules);
  const modulesText = modulesWriting ? `, ${modulesWriting.ready} of ${modulesWriting.total} modules written` : '';
  return (
    <View style={styles.progress}>
      <ProgressBar share={readStageProgress(status.stepsDone, modulesWriting)} />
      <CardNote text={`${status.stepsDone.length} of ${TOTAL_STAGES} steps done${modulesText}`} />
      {card.pickup && <CardNote text={readPickupText(card.pickup)} />}
    </View>
  );
};

export const CourseCard = ({ card }: CourseCardProps) => {
  const colors = useColors();
  const navigate = useNavigate();
  const { status, href } = card;
  return (
    <Card>
      <CardKicker text={readStatusLabel(status)} />
      <AppText weight="medium">{card.title}</AppText>
      {!!card.tagline && (
        <AppText size="small" color={colors.inkSoft}>
          {card.tagline}
        </AppText>
      )}
      {status.kind === 'building' && <BuildProgress card={card} status={status} />}
      {status.kind === 'failed' && !!status.reason && <CardNote isProblem text={status.reason} />}
      {!!href && status.kind === 'ready' && <AppButton isPrimary label="Open course" onPress={() => navigate(href)} />}
    </Card>
  );
};

const styles = StyleSheet.create({ progress: { gap: 6 } });
