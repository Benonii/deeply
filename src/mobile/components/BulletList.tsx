import { StyleSheet, View } from 'react-native';

import { useColors } from '../colors';
import { AppText } from './AppText';
import { RichText } from './RichText';

interface BulletListProps {
  entries: string[];
  firstNumber: number | null;
}

export const BulletList = ({ entries, firstNumber }: BulletListProps) => {
  const colors = useColors();
  return (
    <View style={styles.list}>
      {entries.map((entry, index) => (
        <View key={index} style={styles.entry}>
          <AppText color={colors.muted} style={styles.mark}>
            {firstNumber === null ? '•' : `${firstNumber + index}.`}
          </AppText>
          <RichText text={entry} color={colors.inkSoft} style={styles.text} />
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  list: { gap: 8 },
  entry: { flexDirection: 'row' },
  mark: { minWidth: 24, paddingRight: 6 },
  text: { flex: 1 }
});
