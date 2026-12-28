import { StyleSheet, View } from 'react-native';

import { numberSteps } from '../../engine/codeViews';
import { useColors } from '../colors';
import { AppText } from '../components/AppText';
import { RichText } from '../components/RichText';

import type { CodeLogic } from '../../../convex/lib/courseSchema';

interface CodeStepsProps {
  logic: CodeLogic;
}

function listStepMessages(logic: CodeLogic, stepNumber: number) {
  const { parties, messages } = logic.diagram ?? { parties: [], messages: [] };
  const labels = new Map(parties.map((party) => [party.id, party.label]));
  return messages
    .filter((message) => message.step === stepNumber)
    .map((message) => ({ ...message, from: labels.get(message.from), to: labels.get(message.to) }));
}

export const CodeSteps = ({ logic }: CodeStepsProps) => {
  const colors = useColors();
  const stepNumbers = numberSteps(logic.steps);
  return (
    <View style={styles.steps}>
      <RichText text={logic.goal} color={colors.inkSoft} />
      {logic.steps.map((step, stepIndex) => (
        <View key={step.title} style={styles.step}>
          <AppText size="small" weight="medium" color={colors.muted} style={styles.number}>
            {stepNumbers[stepIndex] ?? '·'}
          </AppText>
          <View style={styles.body}>
            <AppText weight="medium">{step.title}</AppText>
            <RichText text={step.text} color={colors.inkSoft} />
            {listStepMessages(logic, stepIndex + 1).map((message) => (
              <AppText key={message.id} size="small" color={colors.muted}>
                {message.from} to {message.to}: {message.label}
              </AppText>
            ))}
            {step.prints !== undefined && (
              <AppText size="small" weight="code" color={colors.muted}>
                {step.prints.trimEnd()}
              </AppText>
            )}
          </View>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  steps: { gap: 16, padding: 14 },
  step: { flexDirection: 'row' },
  number: { width: 24, lineHeight: 24 },
  body: { flex: 1, gap: 4 }
});
