import { useState } from 'react';

import { buildValueScale, formatChartValue, readLabelStride } from './chartScale';
import { useContainerWidth } from './useContainerWidth';

import type { PointerEvent } from 'react';
import type { ToolCallMessagePartProps } from '@assistant-ui/react';
import type { ChatChart, DrawDiagramOutcome } from '../../convex/lib/types';
import type { ChartGeometry, ChartPartProps, ChartSelectionProps } from '../types';

const COMPACT_WIDTH = 480;

const COMPACT_HEIGHT = 220;

const WIDE_HEIGHT = 280;

const PLOT_MARGIN = { left: 46, right: 14, top: 14, bottom: 34 };

const BAR_GROUP_SHARE = 0.72;

const CATEGORY_LABEL_OFFSET = 18;

function buildGeometry(chart: ChatChart, canvasWidth: number, canvasHeight: number, plottedValues: number[]) {
  const scale = buildValueScale(plottedValues);
  const plotWidth = canvasWidth - PLOT_MARGIN.left - PLOT_MARGIN.right;
  const plotHeight = canvasHeight - PLOT_MARGIN.top - PLOT_MARGIN.bottom;
  const slotWidth = plotWidth / chart.categories.length;
  const geometry: ChartGeometry = {
    plotWidth,
    plotHeight,
    plotBottom: PLOT_MARGIN.top + plotHeight,
    slotWidth,
    scale,
    categoryCenter: (categoryIndex) => PLOT_MARGIN.left + slotWidth * (categoryIndex + 0.5),
    valueHeight: (pointValue) =>
      PLOT_MARGIN.top + plotHeight - ((pointValue - scale.bottom) / (scale.top - scale.bottom)) * plotHeight
  };
  return geometry;
}

function readCategoryAtPointer(event: PointerEvent<SVGSVGElement>, geometry: ChartGeometry, categoryCount: number) {
  const pointerLeft = event.clientX - event.currentTarget.getBoundingClientRect().left - PLOT_MARGIN.left;
  const categoryIndex = Math.floor(pointerLeft / geometry.slotWidth);
  return categoryIndex >= 0 && categoryIndex < categoryCount ? categoryIndex : null;
}

const ChartBars = ({ chart, geometry, visibleSeriesIndexes, selectedIndex }: ChartPartProps) => {
  const groupWidth = geometry.slotWidth * BAR_GROUP_SHARE;
  const barWidth = groupWidth / visibleSeriesIndexes.length;
  const zeroHeight = geometry.valueHeight(0);
  return (
    <g>
      {visibleSeriesIndexes.flatMap((seriesIndex, positionInGroup) =>
        chart.series[seriesIndex].values.map((pointValue, categoryIndex) => (
          <rect
            key={`${chart.series[seriesIndex].name}-${chart.categories[categoryIndex]}`}
            className={`chart-bar chart-series-${seriesIndex} ${selectedIndex === categoryIndex ? 'on' : ''}`}
            x={geometry.categoryCenter(categoryIndex) - groupWidth / 2 + positionInGroup * barWidth + 1}
            y={Math.min(geometry.valueHeight(pointValue), zeroHeight)}
            width={Math.max(1, barWidth - 2)}
            height={Math.abs(zeroHeight - geometry.valueHeight(pointValue))}
            rx="2"
          />
        ))
      )}
    </g>
  );
};

const ChartLines = ({ chart, geometry, visibleSeriesIndexes, selectedIndex }: ChartPartProps) => (
  <g>
    {visibleSeriesIndexes.map((seriesIndex) => {
      const series = chart.series[seriesIndex];
      const points = series.values.map(
        (pointValue, categoryIndex) => `${geometry.categoryCenter(categoryIndex)},${geometry.valueHeight(pointValue)}`
      );
      return (
        <g key={series.name} className={`chart-line chart-series-${seriesIndex}`}>
          <polyline points={points.join(' ')} />
          {series.values.map((pointValue, categoryIndex) => (
            <circle
              key={chart.categories[categoryIndex]}
              className={selectedIndex === categoryIndex ? 'on' : ''}
              cx={geometry.categoryCenter(categoryIndex)}
              cy={geometry.valueHeight(pointValue)}
              r={selectedIndex === categoryIndex ? 5 : 3.5}
            />
          ))}
        </g>
      );
    })}
  </g>
);

const ChartGrid = ({ geometry, canvasWidth }: { geometry: ChartGeometry; canvasWidth: number }) => (
  <g>
    {geometry.scale.ticks.map((tick) => (
      <g key={tick} className="chart-tick">
        <line
          x1={PLOT_MARGIN.left}
          x2={canvasWidth - PLOT_MARGIN.right}
          y1={geometry.valueHeight(tick)}
          y2={geometry.valueHeight(tick)}
          className={tick === 0 ? 'chart-zero' : ''}
        />
        <text x={PLOT_MARGIN.left - 6} y={geometry.valueHeight(tick) + 4} textAnchor="end">
          {formatChartValue(tick)}
        </text>
      </g>
    ))}
  </g>
);

const ChartCategoryLabels = ({ chart, geometry, selectedIndex }: Omit<ChartPartProps, 'visibleSeriesIndexes'>) => {
  const longestLabelLength = Math.max(...chart.categories.map((category) => category.length));
  const labelStride = readLabelStride(chart.categories.length, longestLabelLength, geometry.plotWidth);
  const isLabelShown = (categoryIndex: number) => categoryIndex % labelStride === 0 || categoryIndex === selectedIndex;
  return (
    <g>
      {chart.categories.map((category, categoryIndex) =>
        isLabelShown(categoryIndex) ? (
          <text
            key={category}
            className={`chart-category ${categoryIndex === selectedIndex ? 'on' : ''}`}
            x={geometry.categoryCenter(categoryIndex)}
            y={geometry.plotBottom + CATEGORY_LABEL_OFFSET}
            textAnchor="middle"
          >
            {category}
          </text>
        ) : null
      )}
    </g>
  );
};

const ChartCanvas = ({
  canvasWidth,
  ...selection
}: ChartSelectionProps & {
  canvasWidth: number;
}) => {
  const { chart, visibleSeriesIndexes, selectedIndex, onSelect } = selection;
  const canvasHeight = canvasWidth < COMPACT_WIDTH ? COMPACT_HEIGHT : WIDE_HEIGHT;
  const plottedValues = visibleSeriesIndexes.flatMap((seriesIndex) => chart.series[seriesIndex].values);
  const geometry = buildGeometry(chart, canvasWidth, canvasHeight, plottedValues);
  const selectAtPointer = (event: PointerEvent<SVGSVGElement>) => {
    const categoryIndex = readCategoryAtPointer(event, geometry, chart.categories.length);
    if (categoryIndex !== null) onSelect(categoryIndex);
  };
  const SeriesMarks = chart.kind === 'bar' ? ChartBars : ChartLines;
  return (
    <svg
      className="chart-canvas"
      width={canvasWidth}
      height={canvasHeight}
      viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
      role="img"
      aria-label={`${chart.title}: ${chart.yAxisLabel} by ${chart.xAxisLabel}`}
      onPointerDown={selectAtPointer}
      onPointerMove={(event) => {
        if (event.pointerType === 'mouse') selectAtPointer(event);
      }}
    >
      <ChartGrid geometry={geometry} canvasWidth={canvasWidth} />
      {selectedIndex !== null && (
        <line
          className="chart-guide"
          x1={geometry.categoryCenter(selectedIndex)}
          x2={geometry.categoryCenter(selectedIndex)}
          y1={PLOT_MARGIN.top}
          y2={geometry.plotBottom}
        />
      )}
      <SeriesMarks
        chart={chart}
        geometry={geometry}
        visibleSeriesIndexes={visibleSeriesIndexes}
        selectedIndex={selectedIndex}
      />
      <ChartCategoryLabels chart={chart} geometry={geometry} selectedIndex={selectedIndex} />
    </svg>
  );
};

const ChartReadout = ({ chart, visibleSeriesIndexes, selectedIndex, onSelect }: ChartSelectionProps) => {
  const lastIndex = chart.categories.length - 1;
  const shownIndex = selectedIndex ?? lastIndex;
  return (
    <div className="chart-readout">
      <button
        type="button"
        onClick={() => onSelect(Math.max(0, shownIndex - 1))}
        disabled={shownIndex === 0}
        aria-label="Previous point"
      >
        ←
      </button>
      <div className="chart-readout-values" aria-live="polite">
        <span className="chart-readout-category">
          {chart.xAxisLabel}: {chart.categories[shownIndex]}
        </span>
        {visibleSeriesIndexes.map((seriesIndex) => (
          <span key={chart.series[seriesIndex].name} className="chart-readout-value">
            <span className={`chart-swatch chart-series-${seriesIndex}`} />
            {chart.series[seriesIndex].name}:{' '}
            <strong>{formatChartValue(chart.series[seriesIndex].values[shownIndex])}</strong>
          </span>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onSelect(Math.min(lastIndex, shownIndex + 1))}
        disabled={shownIndex === lastIndex}
        aria-label="Next point"
      >
        →
      </button>
    </div>
  );
};

const ChartLegend = ({
  chart,
  hiddenSeriesIndexes,
  onToggle
}: {
  chart: ChatChart;
  hiddenSeriesIndexes: number[];
  onToggle: (seriesIndex: number) => void;
}) => (
  <div className="chart-legend">
    {chart.series.map((series, seriesIndex) => (
      <button
        key={series.name}
        type="button"
        className="chart-legend-item"
        aria-pressed={!hiddenSeriesIndexes.includes(seriesIndex)}
        onClick={() => onToggle(seriesIndex)}
      >
        <span className={`chart-swatch chart-series-${seriesIndex}`} />
        {series.name}
      </button>
    ))}
  </div>
);

const DrawnChart = ({ chart }: { chart: ChatChart }) => {
  const { containerReference, containerWidth } = useContainerWidth();
  const [hiddenSeriesIndexes, setHiddenSeriesIndexes] = useState<number[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const visibleSeriesIndexes = chart.series
    .map((_, seriesIndex) => seriesIndex)
    .filter((seriesIndex) => !hiddenSeriesIndexes.includes(seriesIndex));
  const toggleSeries = (seriesIndex: number) => {
    const isHidden = hiddenSeriesIndexes.includes(seriesIndex);
    if (!isHidden && visibleSeriesIndexes.length === 1) return;
    setHiddenSeriesIndexes((current) =>
      isHidden ? current.filter((hiddenIndex) => hiddenIndex !== seriesIndex) : [...current, seriesIndex]
    );
  };
  const selection = { chart, visibleSeriesIndexes, selectedIndex, onSelect: setSelectedIndex };
  return (
    <figure className="chat-chart">
      <figcaption className="flow-head">
        <div>
          <div className="flow-kicker">Interactive chart</div>
          <div className="flow-title">{chart.title}</div>
        </div>
      </figcaption>
      {chart.series.length > 1 && (
        <ChartLegend chart={chart} hiddenSeriesIndexes={hiddenSeriesIndexes} onToggle={toggleSeries} />
      )}
      <div className="chart-plot" ref={containerReference}>
        <div className="chart-axis-label">{chart.yAxisLabel}</div>
        {containerWidth !== null && <ChartCanvas canvasWidth={containerWidth} {...selection} />}
        <div className="chart-axis-label chart-axis-label-horizontal">{chart.xAxisLabel}</div>
      </div>
      <ChartReadout {...selection} />
      {chart.caption && <div className="flow-caption">{chart.caption}</div>}
    </figure>
  );
};

export const ChartToolCard = ({ args, result, status }: ToolCallMessagePartProps<ChatChart, DrawDiagramOutcome>) => {
  if (status.type === 'running')
    return (
      <div className="chat-diagram-drawing" role="status">
        Drawing a chart…
      </div>
    );
  if (result?.kind !== 'drawn') return null;
  return <DrawnChart chart={args} />;
};
