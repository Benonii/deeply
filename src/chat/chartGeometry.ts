import { buildValueScale } from './chartScale';

import type { ChatChart } from '../../convex/lib/types';
import type { ChartGeometry } from '../types';

const COMPACT_WIDTH = 480;

const COMPACT_HEIGHT = 220;

const WIDE_HEIGHT = 280;

export const PLOT_MARGIN = { left: 46, right: 14, top: 14, bottom: 34 };

export const BAR_GROUP_SHARE = 0.72;

export const CATEGORY_LABEL_OFFSET = 18;

export function buildGeometry(chart: ChatChart, canvasWidth: number, canvasHeight: number, plottedValues: number[]) {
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

export function readCanvasHeight(canvasWidth: number): number {
  return canvasWidth < COMPACT_WIDTH ? COMPACT_HEIGHT : WIDE_HEIGHT;
}
