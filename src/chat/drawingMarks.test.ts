import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { stripChartMarkers } from './chartText';
import { stripDrawingMarks } from './drawingMarks';

describe('the words on a drawing', () => {
  it('shows a course mark as its words and keeps formula stars', () => {
    assert.equal(
      stripDrawingMarks('[[object-store|Stores]] and [[key::a unique name]]: a*b*c'),
      'Stores and key: a*b*c'
    );
  });

  it('cleans every word a chart shows', () => {
    const chart = stripChartMarkers({
      kind: 'bar',
      title: 'Size of [[object-store|stores]]',
      caption: 'Each [[store]] counts',
      xAxisLabel: '[[store]]',
      yAxisLabel: '[[size::how big it is]]',
      categories: ['[[key]]'],
      series: [{ name: '[[value]]', values: [1] }]
    });
    assert.doesNotMatch(JSON.stringify(chart), /\[\[|::/);
  });
});
