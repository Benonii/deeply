import { Pressable, StyleSheet } from 'react-native';

import { readOptionLetter } from '../../../convex/lib/quiz';
import { useColors } from '../colors';
import { AppText } from '../components/AppText';
import { RichText } from '../components/RichText';
import { fadeColor } from '../palette';
import { CARD_RADIUS, TOUCH_SIZE } from '../sizes';

export type OptionState = 'open' | 'picked' | 'right' | 'wrong' | 'dimmed';

interface ChoiceOptionProps {
  text: string;
  index: number;
  state: OptionState;
  isDisabled?: boolean;
  onPress: () => void;
}

const WASH_OPACITY = 0.1;

export const ChoiceOption = ({ text, index, state, isDisabled = false, onPress }: ChoiceOptionProps) => {
  const colors = useColors();
  const stateColors = { open: null, dimmed: null, picked: colors.accent, right: colors.right, wrong: colors.wrong };
  const stateColor = stateColors[state];
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: state === 'picked', disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.option,
        {
          borderColor: stateColor ?? colors.line,
          backgroundColor: stateColor ? fadeColor(stateColor, WASH_OPACITY) : colors.ground
        },
        state === 'dimmed' && styles.dimmed
      ]}
    >
      <AppText size="small" weight="medium" color={stateColor ?? colors.muted} style={styles.letter}>
        {readOptionLetter(index)}
      </AppText>
      <RichText text={text} style={styles.text} />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  option: {
    minHeight: TOUCH_SIZE,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderRadius: CARD_RADIUS
  },
  letter: { lineHeight: 24 },
  text: { flex: 1 },
  dimmed: { opacity: 0.5 }
});
