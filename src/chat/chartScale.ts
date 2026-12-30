import type { ChartValueScale } from '../types';

const TICK_TARGET = 4;

function readNiceStep(span: number): number {
  const roughStep = span / TICK_TARGET;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const multiplier = [1, 2, 2.5, 5, 10].find((candidate) => candidate * magnitude >= roughStep) ?? 10;
  return multiplier * magnitude;
}

export function buildValueScale(plottedValues: number[]): ChartValueScale {
  const smallest = Math.min(0, ...plottedValues);
  const largest = Math.max(0, ...plottedValues);
  const span = largest > smallest ? largest - smallest : 1;
  const step = readNiceStep(span);
  const bottom = Math.floor(smallest / step) * step;
  const top = largest > 0 ? Math.ceil(largest / step) * step : step;
  const tickCount = Math.round((top - bottom) / step);
  const ticks = Array.from({ length: tickCount + 1 }, (_, tickIndex) =>
    Number((bottom + tickIndex * step).toPrecision(12))
  );
  return { bottom, top, ticks };
}

let valueFormat: Intl.NumberFormat | null = null;

let largeValueFormat: Intl.NumberFormat | null = null;

function formatPlainValue(pointValue: number): string {
  valueFormat ??= new Intl.NumberFormat('en', { maximumFractionDigits: 3 });
  return valueFormat.format(pointValue);
}

function formatLargeValue(pointValue: number): string {
  largeValueFormat ??= new Intl.NumberFormat('en', { maximumFractionDigits: 1, notation: 'compact' });
  return largeValueFormat.format(pointValue);
}

const SUPERSCRIPT_DIGITS: Record<string, string> = {
  '-': '⁻',
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹'
};

function formatPowerOfTen(pointValue: number): string {
  const [mantissa, exponent] = pointValue.toExponential(1).split('e');
  const superscriptExponent = [...Number(exponent).toString()]
    .map((character) => SUPERSCRIPT_DIGITS[character])
    .join('');
  const shownMantissa = mantissa.replace(/\.0$/, '');
  return shownMantissa === '1' ? `10${superscriptExponent}` : `${shownMantissa}×10${superscriptExponent}`;
}

export function formatChartValue(pointValue: number): string {
  const size = Math.abs(pointValue);
  if (size === 0) return '0';
  if (size >= 100000) return formatLargeValue(pointValue);
  if (size < 0.01) return formatPowerOfTen(pointValue);
  return formatPlainValue(pointValue);
}

export function readLabelStride(categoryCount: number, longestLabelLength: number, plotWidth: number): number {
  const labelWidth = longestLabelLength * 7 + 10;
  const fittingLabels = Math.max(1, Math.floor(plotWidth / labelWidth));
  return Math.max(1, Math.ceil(categoryCount / fittingLabels));
}
