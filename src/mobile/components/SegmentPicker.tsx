import { Pressable, StyleSheet, View } from 'react-native';

import { useColors } from '../colors';
import { AppText } from './AppText';

interface SegmentPickerProps<Key extends string> {
  options: { key: Key; label: string }[];
  chosen: string;
  onChoose: (key: Key) => void;
}

const HEIGHT = 36;

export const SegmentPicker = <Key extends string>({ options, chosen, onChoose }: SegmentPickerProps<Key>) => {
  const colors = useColors();
  return (
    <View accessibilityRole="radiogroup" style={styles.row}>
      {options.map(({ key, label }) => {
        const isChosen = key === chosen;
        return (
          <Pressable
            key={key}
            accessibilityRole="radio"
            accessibilityState={{ checked: isChosen }}
            hitSlop={4}
            onPress={() => onChoose(key)}
            style={[
              styles.option,
              {
                borderColor: isChosen ? colors.strongLine : colors.line,
                backgroundColor: isChosen ? colors.panel : colors.ground
              }
            ]}
          >
            <AppText size="small" weight="medium" color={isChosen ? colors.ink : colors.muted} numberOfLines={1}>
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  option: {
    height: HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: 11,
    borderWidth: 1,
    borderRadius: HEIGHT / 2
  }
});
