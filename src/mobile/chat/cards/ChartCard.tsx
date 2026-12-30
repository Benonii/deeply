import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatChartValue } from '../../../chat/chartScale';
import { stripChartMarkers } from '../../../chat/chartText';
import { useColors } from '../../colors';
import { AppText } from '../../components/AppText';
import { Card } from '../../components/Card';
import { CardNote } from './CardNote';
import { ChartDrawing } from './ChartDrawing';

import type { ChatChart, DrawDiagramOutcome } from '../../../../convex/lib/types';
import type { ToolCardProps } from '../../types';

const DOT_SIZE = 9;

const DrawnChart = ({ chart }: { chart: ChatChart }) => {
  const colors = useColors();
  const [canvasWidth, setCanvasWidth] = useState(0);
  const [chosenIndex, setChosenIndex] = useState(chart.categories.length - 1);
  const seriesColors = [colors.accent, colors.second, colors.third, colors.muted];
  return (
    <Card>
      <AppText weight="medium">{chart.title}</AppText>
      <CardNote text={chart.yAxisLabel} />
      <View onLayout={(event) => setCanvasWidth(event.nativeEvent.layout.width)}>
        {canvasWidth > 0 && (
          <ChartDrawing
            chart={chart}
            canvasWidth={canvasWidth}
            seriesColors={seriesColors}
            chosenIndex={chosenIndex}
            onChoose={setChosenIndex}
          />
        )}
      </View>
      <AppText size="small" weight="medium">
        {chart.xAxisLabel}: {chart.categories[chosenIndex]}
      </AppText>
      {chart.series.map((series, seriesIndex) => (
        <View key={series.name} style={styles.series}>
          <View style={[styles.dot, { backgroundColor: seriesColors[seriesIndex] }]} />
          <AppText size="small" color={colors.inkSoft} style={styles.name}>
            {series.name}
          </AppText>
          <AppText size="small" weight="medium">
            {formatChartValue(series.values[chosenIndex] ?? 0)}
          </AppText>
        </View>
      ))}
      {!!chart.caption && <CardNote text={chart.caption} />}
    </Card>
  );
};

export const ChartCard = ({ input, output }: ToolCardProps<DrawDiagramOutcome>) => {
  if (!output) return <CardNote text="Drawing a chart" />;
  return output.kind === 'drawn' ? <DrawnChart chart={stripChartMarkers(input as ChatChart)} /> : null;
};

const styles = StyleSheet.create({
  series: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE },
  name: { flex: 1 }
});
