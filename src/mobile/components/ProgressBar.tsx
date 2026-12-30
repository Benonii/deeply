import { StyleSheet, View } from 'react-native';

import { useColors } from '../colors';

interface ProgressBarProps {
  share: number;
}

const HEIGHT = 5;

export const ProgressBar = ({ share }: ProgressBarProps) => {
  const colors = useColors();
  const percent = Math.round(Math.min(1, Math.max(0, share)) * 100);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={[styles.track, { backgroundColor: colors.panel }]}
    >
      <View style={[styles.filled, { width: `${percent}%`, backgroundColor: colors.accent }]} />
    </View>
  );
};

const styles = StyleSheet.create({
  track: { height: HEIGHT, overflow: 'hidden', borderRadius: HEIGHT },
  filled: { height: HEIGHT, borderRadius: HEIGHT }
});
