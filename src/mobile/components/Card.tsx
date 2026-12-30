import { StyleSheet, View } from 'react-native';

import { useColors } from '../colors';
import { CARD_RADIUS } from '../sizes';

import type { ViewProps } from 'react-native';

export const Card = ({ style, ...viewProps }: ViewProps) => {
  const colors = useColors();
  return (
    <View {...viewProps} style={[styles.card, { borderColor: colors.line, backgroundColor: colors.ground }, style]} />
  );
};

const styles = StyleSheet.create({
  card: { gap: 10, padding: 16, borderWidth: 1, borderRadius: CARD_RADIUS }
});
