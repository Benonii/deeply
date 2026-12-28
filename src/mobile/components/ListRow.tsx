import { Pressable, StyleSheet, View } from 'react-native';

import { useColors } from '../colors';
import { PAGE_PADDING } from '../sizes';
import { AppText } from './AppText';

import type { ReactNode } from 'react';

interface ListRowProps {
  title: string;
  detail: string;
  mark: ReactNode;
  isIndented?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  children?: ReactNode;
}

const INDENT = 28;

export const ListRow = ({ title, detail, mark, isIndented = false, onPress, onLongPress, children }: ListRowProps) => {
  const colors = useColors();
  return (
    <View style={[styles.row, { borderBottomColor: colors.line }, isIndented && styles.indented]}>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        onLongPress={onLongPress}
        style={({ pressed }) => [styles.target, pressed && styles.pressed]}
      >
        {mark}
        <View style={styles.words}>
          <AppText weight="medium" numberOfLines={2}>
            {title}
          </AppText>
          {detail !== '' && (
            <AppText size="small" color={colors.muted} numberOfLines={2}>
              {detail}
            </AppText>
          )}
        </View>
      </Pressable>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, borderBottomWidth: 1, paddingHorizontal: PAGE_PADDING },
  indented: { paddingLeft: PAGE_PADDING + INDENT },
  target: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  words: { flex: 1, gap: 1 },
  pressed: { opacity: 0.6 }
});
