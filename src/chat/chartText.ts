import { stripDrawingMarks } from './drawingMarks';

import type { ChatChart } from '../../convex/lib/types';

export function stripChartMarkers(chart: ChatChart): ChatChart {
  return {
    ...chart,
    title: stripDrawingMarks(chart.title),
    caption: chart.caption && stripDrawingMarks(chart.caption),
    xAxisLabel: stripDrawingMarks(chart.xAxisLabel),
    yAxisLabel: stripDrawingMarks(chart.yAxisLabel),
    categories: chart.categories.map(stripDrawingMarks),
    series: chart.series.map((series) => ({ ...series, name: stripDrawingMarks(series.name) }))
  };
}
