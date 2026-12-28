import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useColors } from '../colors';
import { CARD_RADIUS } from '../sizes';
import { RichText } from './RichText';

interface DataTableProps {
  header: string[] | null;
  rows: string[][];
}

const SMALLEST_COLUMN_WIDTH = 150;

const FRAME_BORDERS = 2;

export const DataTable = ({ header, rows }: DataTableProps) => {
  const colors = useColors();
  const [frameWidth, setFrameWidth] = useState(0);
  const columnCount = Math.max(1, ...rows.map((row) => row.length));
  const width = Math.max(SMALLEST_COLUMN_WIDTH, (frameWidth - FRAME_BORDERS) / columnCount);
  const allRows = header ? [header, ...rows] : rows;
  return (
    <View
      style={[styles.frame, { borderColor: colors.line }]}
      onLayout={({ nativeEvent }) => setFrameWidth(nativeEvent.layout.width)}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View>
          {allRows.map((row, rowIndex) => {
            const isHeader = header !== null && rowIndex === 0;
            const rowStyle = isHeader
              ? { backgroundColor: colors.raised }
              : rowIndex > 0 && { borderTopWidth: 1, borderTopColor: colors.line };
            return (
              <View key={rowIndex} style={[styles.row, rowStyle]}>
                {row.map((cell, cellIndex) => (
                  <View key={cellIndex} style={[styles.cell, { width }]}>
                    <RichText
                      text={cell}
                      size="small"
                      weight={isHeader || cellIndex === 0 ? 'medium' : 'regular'}
                      color={isHeader ? colors.muted : colors.inkSoft}
                    />
                  </View>
                ))}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', borderWidth: 1, borderRadius: CARD_RADIUS },
  row: { flexDirection: 'row' },
  cell: { paddingHorizontal: 12, paddingVertical: 10 }
});
