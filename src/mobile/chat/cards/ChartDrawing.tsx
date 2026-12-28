import { Circle, G, Line, Polyline, Rect, Svg, Text as SvgText } from 'react-native-svg';

import {
  BAR_GROUP_SHARE,
  buildGeometry,
  CATEGORY_LABEL_OFFSET,
  PLOT_MARGIN,
  readCanvasHeight
} from '../../../chat/chartGeometry';
import { formatChartValue, readLabelStride } from '../../../chat/chartScale';
import { useColors } from '../../colors';
import { FONTS, TEXT_SIZES } from '../../sizes';

import type { ChatChart } from '../../../../convex/lib/types';
import type { ChartGeometry } from '../../../types';

interface ChartDrawingProps {
  chart: ChatChart;
  canvasWidth: number;
  seriesColors: string[];
  chosenIndex: number;
  onChoose: (categoryIndex: number) => void;
}

interface SeriesMarksProps {
  chart: ChatChart;
  geometry: ChartGeometry;
  seriesColors: string[];
  chosenIndex: number;
}

const QUIET_OPACITY = 0.55;

const LABEL_FONT = { fontFamily: FONTS.regular, fontSize: TEXT_SIZES.tiny };

const ChartBars = ({ chart, geometry, seriesColors, chosenIndex }: SeriesMarksProps) => {
  const groupWidth = geometry.slotWidth * BAR_GROUP_SHARE;
  const barWidth = groupWidth / chart.series.length;
  const zeroHeight = geometry.valueHeight(0);
  return chart.series.flatMap((series, seriesIndex) =>
    series.values.map((pointValue, categoryIndex) => (
      <Rect
        key={`${series.name}-${categoryIndex}`}
        x={geometry.categoryCenter(categoryIndex) - groupWidth / 2 + seriesIndex * barWidth + 1}
        y={Math.min(geometry.valueHeight(pointValue), zeroHeight)}
        width={Math.max(1, barWidth - 2)}
        height={Math.abs(zeroHeight - geometry.valueHeight(pointValue))}
        rx={2}
        fill={seriesColors[seriesIndex]}
        opacity={categoryIndex === chosenIndex ? 1 : QUIET_OPACITY}
      />
    ))
  );
};

const ChartLines = ({ chart, geometry, seriesColors, chosenIndex }: SeriesMarksProps) =>
  chart.series.map((series, seriesIndex) => {
    const color = seriesColors[seriesIndex];
    const points = series.values.map((pointValue, categoryIndex) => ({
      x: geometry.categoryCenter(categoryIndex),
      y: geometry.valueHeight(pointValue)
    }));
    return (
      <G key={series.name}>
        <Polyline points={points.map(({ x, y }) => `${x},${y}`).join(' ')} fill="none" stroke={color} strokeWidth={2} />
        {points.map(({ x, y }, categoryIndex) => (
          <Circle key={categoryIndex} cx={x} cy={y} r={categoryIndex === chosenIndex ? 5 : 3} fill={color} />
        ))}
      </G>
    );
  });

export const ChartDrawing = ({ chart, canvasWidth, seriesColors, chosenIndex, onChoose }: ChartDrawingProps) => {
  const colors = useColors();
  const canvasHeight = readCanvasHeight(canvasWidth);
  const plottedValues = chart.series.flatMap((series) => series.values);
  const geometry = buildGeometry(chart, canvasWidth, canvasHeight, plottedValues);
  const longestLabelLength = Math.max(...chart.categories.map((category) => category.length));
  const labelStride = readLabelStride(chart.categories.length, longestLabelLength, geometry.plotWidth);
  const SeriesMarks = chart.kind === 'bar' ? ChartBars : ChartLines;
  return (
    <Svg
      width={canvasWidth}
      height={canvasHeight}
      accessibilityLabel={`${chart.title}: ${chart.yAxisLabel} by ${chart.xAxisLabel}`}
    >
      {geometry.scale.ticks.map((tick) => (
        <G key={tick}>
          <Line
            x1={PLOT_MARGIN.left}
            x2={canvasWidth - PLOT_MARGIN.right}
            y1={geometry.valueHeight(tick)}
            y2={geometry.valueHeight(tick)}
            stroke={tick === 0 ? colors.strongLine : colors.line}
          />
          <SvgText
            {...LABEL_FONT}
            x={PLOT_MARGIN.left - 6}
            y={geometry.valueHeight(tick) + 4}
            textAnchor="end"
            fill={colors.muted}
          >
            {formatChartValue(tick)}
          </SvgText>
        </G>
      ))}
      <SeriesMarks chart={chart} geometry={geometry} seriesColors={seriesColors} chosenIndex={chosenIndex} />
      {chart.categories.map((category, categoryIndex) => (
        <G key={category}>
          {categoryIndex % labelStride === 0 && (
            <SvgText
              {...LABEL_FONT}
              x={geometry.categoryCenter(categoryIndex)}
              y={geometry.plotBottom + CATEGORY_LABEL_OFFSET}
              textAnchor="middle"
              fill={categoryIndex === chosenIndex ? colors.ink : colors.muted}
            >
              {category}
            </SvgText>
          )}
          <Rect
            x={geometry.categoryCenter(categoryIndex) - geometry.slotWidth / 2}
            y={0}
            width={geometry.slotWidth}
            height={canvasHeight}
            fill="transparent"
            onPress={() => onChoose(categoryIndex)}
          />
        </G>
      ))}
    </Svg>
  );
};
