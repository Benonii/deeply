import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildValueScale, formatChartValue, readLabelStride } from './chartScale';

describe('chart scale', () => {
  it('picks round ticks that cover every value from zero', () => {
    assert.deepEqual(buildValueScale([0.001, 39.347, 100]).ticks, [0, 25, 50, 75, 100]);
    assert.deepEqual(buildValueScale([3, 7]).ticks, [0, 2, 4, 6, 8]);
  });

  it('reaches below zero for negative values', () => {
    const scale = buildValueScale([-12, 30]);
    assert.ok(scale.bottom <= -12 && scale.top >= 30);
    assert.ok(scale.ticks.includes(0));
  });

  it('still draws an axis when every value is zero', () => {
    const scale = buildValueScale([0, 0]);
    assert.ok(scale.top > scale.bottom);
  });

  it('formats small and large values', () => {
    assert.equal(formatChartValue(0.1954), '0.195');
    assert.equal(formatChartValue(2500000), '2.5M');
    assert.equal(formatChartValue(0), '0');
    assert.equal(formatChartValue(0.00000000325), '3.3×10⁻⁹');
    assert.equal(formatChartValue(0.0001), '10⁻⁴');
  });

  it('gives tiny values distinct ticks', () => {
    const ticks = buildValueScale([1e-9, 4e-8]).ticks.map(formatChartValue);
    assert.equal(new Set(ticks).size, ticks.length);
  });

  it('skips labels when they would overlap', () => {
    assert.equal(readLabelStride(24, 4, 300), 4);
    assert.equal(readLabelStride(5, 4, 600), 1);
  });
});
