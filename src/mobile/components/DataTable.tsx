import { ScrollView, StyleSheet, View } from 'react-native';

import { useColors } from '../colors';
import { CARD_RADIUS } from '../sizes';
import { RichText } from './RichText';

interface DataTableProps {
  header: string[] | null;
  rows: string[][];
}

const COLUMN_WIDTH = 150;

export const DataTable = ({ header, rows }: DataTableProps) => {
  const colors = useColors();
  const allRows = header ? [header, ...rows] : rows;
  return (
    <View style={[styles.frame, { borderColor: colors.line }]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.table}>
        <View style={styles.rows}>
          {allRows.map((row, rowIndex) => {
            const isHeader = header !== null && rowIndex === 0;
            const rowStyle = isHeader
              ? { backgroundColor: colors.raised }
              : rowIndex > 0 && { borderTopWidth: 1, borderTopColor: colors.line };
            return (
              <View key={rowIndex} style={[styles.row, rowStyle]}>
                {row.map((cell, cellIndex) => (
                  <View key={cellIndex} style={styles.cell}>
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
  table: { minWidth: '100%' },
  rows: { flexGrow: 1 },
  row: { flexDirection: 'row' },
  cell: { flexBasis: COLUMN_WIDTH, flexGrow: 1, paddingHorizontal: 12, paddingVertical: 10 }
});
