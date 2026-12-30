import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { useColors } from '../colors';
import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { RichText } from './RichText';

import type { FlowStep } from '../../types';

interface DiagramStepsProps {
  steps: FlowStep[];
  stepIndex: number;
  onChoose: (stepIndex: number) => void;
}

export const DiagramSteps = ({ steps, stepIndex, onChoose }: DiagramStepsProps) => {
  const colors = useColors();
  const step = steps[stepIndex];
  return (
    <View style={[styles.steps, { borderTopColor: colors.line }]}>
      {steps.length > 1 && (
        <View style={styles.controls}>
          <IconButton
            label="Previous step"
            icon={ChevronLeft}
            isDisabled={stepIndex === 0}
            onPress={() => onChoose(stepIndex - 1)}
          />
          <AppText size="small" color={colors.muted}>
            Step {stepIndex + 1} of {steps.length}
          </AppText>
          <IconButton
            label="Next step"
            icon={ChevronRight}
            isDisabled={stepIndex === steps.length - 1}
            onPress={() => onChoose(stepIndex + 1)}
          />
        </View>
      )}
      <AppText weight="medium">{step.title}</AppText>
      <RichText text={step.text} color={colors.inkSoft} />
    </View>
  );
};

const styles = StyleSheet.create({
  steps: { gap: 6, paddingTop: 8, borderTopWidth: 1 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -12 }
});
