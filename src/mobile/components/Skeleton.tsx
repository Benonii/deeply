import { StyleSheet, View } from 'react-native';

import { useColors } from '../colors';

import type { DimensionValue } from 'react-native';

interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
}

export const Skeleton = ({ width = '100%', height = 14 }: SkeletonProps) => {
  const colors = useColors();
  return <View style={[styles.block, { width, height, backgroundColor: colors.panel }]} />;
};

interface SkeletonListProps {
  rowCount: number;
  rowHeight: number;
}

export const SkeletonList = ({ rowCount, rowHeight }: SkeletonListProps) => (
  <View accessibilityLabel="Loading" style={styles.list}>
    {Array.from({ length: rowCount }, (_, row) => (
      <Skeleton key={row} height={rowHeight} />
    ))}
  </View>
);

const styles = StyleSheet.create({
  block: { borderRadius: 10 },
  list: { gap: 12 }
});
