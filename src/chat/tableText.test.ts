import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { stripTableMarkers } from './tableText';

const MARKER = '\u{E200}cite\u{E202}turn0search0\u{E201}';

describe('the text of a table card', () => {
  it('drops web search citation markers from every part and keeps numbers and unknown values', () => {
    const table = stripTableMarkers({
      title: `Plans compared ${MARKER}`,
      caption: `From the price page ${MARKER}`,
      columns: ['Plan', `Price ${MARKER}`],
      rows: [
        [`Free ${MARKER}`, 0],
        ['Team', `$20 a month ${MARKER}`],
        ['Enterprise', null]
      ]
    });
    assert.deepEqual(table, {
      title: 'Plans compared',
      caption: 'From the price page',
      columns: ['Plan', 'Price'],
      rows: [
        ['Free', 0],
        ['Team', '$20 a month'],
        ['Enterprise', null]
      ]
    });
  });
});
