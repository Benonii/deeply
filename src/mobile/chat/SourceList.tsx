import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { useColors } from '../colors';
import { AppText } from '../components/AppText';
import { listMessageSources } from './messageSources';

import type { MessagePart } from '../types';

interface SourceListProps {
  parts: MessagePart[];
}

export const SourceList = ({ parts }: SourceListProps) => {
  const colors = useColors();
  const sources = listMessageSources(parts);
  if (sources.length === 0) return null;
  return (
    <View accessibilityLabel="Sources" style={styles.sources}>
      {sources.map(({ address, host }) => (
        <Pressable
          key={address}
          accessibilityRole="link"
          hitSlop={8}
          onPress={() => void Linking.openURL(address).catch(() => {})}
          style={[styles.source, { borderColor: colors.line }]}
        >
          <AppText size="small" color={colors.muted} numberOfLines={1}>
            {host}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  sources: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  source: { paddingHorizontal: 12, paddingVertical: 4, borderWidth: 1, borderRadius: 16 }
});
