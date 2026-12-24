import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { renderStoredMessage } from '../lib/chatHistory';
import { checkTable, readTableRow } from './diagram';
import { FAKE_COMPARISON_TABLE, FAKE_TABLE } from './fakeTables';
import { drawTableInput } from './validators';

import type { ChatTable } from '../lib/types';

function readStoredTable(table: ChatTable): string {
  return renderStoredMessage({
    id: 'message',
    role: 'assistant',
    createdAt: 0,
    parts: [{ type: 'tool-draw_table', input: table, output: checkTable(table) }]
  });
}

describe('draw_table', () => {
  it('accepts both fixture tables, one with a short row and no caption', () => {
    for (const table of [FAKE_TABLE, FAKE_COMPARISON_TABLE]) {
      assert.ok(drawTableInput.safeParse(table).success);
      assert.deepEqual(checkTable(table), { kind: 'drawn' });
    }
  });

  it('accepts a table with no title, a number cell, a null cell and an empty corner header', () => {
    const table = drawTableInput.parse({ columns: ['', 'Speed', 'Cost'], rows: [['Bus', 40, null]] });
    assert.deepEqual(checkTable(table), { kind: 'drawn' });
    assert.deepEqual(readTableRow(table, table.rows[0]), { label: 'Bus', valueTexts: ['40', null] });
  });

  it('fills a short row with empty places, so every row has a cell per column', () => {
    const shortRow = FAKE_COMPARISON_TABLE.rows.at(-1) ?? [];
    assert.deepEqual(readTableRow(FAKE_COMPARISON_TABLE, shortRow).valueTexts, [
      'The order it yields',
      'Allowed',
      null,
      null
    ]);
  });

  it('draws a row whose only value is unknown, since the card says so', () => {
    const rows = [
      ['Free', 0],
      ['Team', null]
    ];
    assert.deepEqual(checkTable({ columns: ['Plan', 'Price'], rows }), { kind: 'drawn' });
  });

  it('names what cannot be shown: a value past the last column, an empty row, a column with no header', () => {
    const outcome = checkTable({
      columns: ['Option', 'Pros', ' '],
      rows: [
        ['Bus', 'Cheap', 'Slow', 'Late'],
        ['', null]
      ]
    });
    assert.deepEqual(outcome, {
      kind: 'rejected',
      problems: ['column 3 has no header', 'row "Bus" has 4 cells for 3 columns', 'row 2 is empty']
    });
  });

  it('rejects a table of labels with no values at all', () => {
    assert.deepEqual(checkTable({ columns: ['Option', 'Pros'], rows: [['Bus'], ['Train']] }), {
      kind: 'rejected',
      problems: ['no row has a value after its label']
    });
  });

  it('says which size to use when a table is too long or has too many or too few columns', () => {
    const columns = Array.from({ length: 7 }, (_, index) => `Column ${index + 1}`);
    const rows = Array.from({ length: 13 }, (_, index) => [`Row ${index + 1}`, 'value']);
    const table = drawTableInput.parse({ columns, rows });
    assert.deepEqual(checkTable(table), {
      kind: 'rejected',
      problems: ['the table has 7 columns, use 2 to 6', 'the table has 13 rows, use at most 12']
    });
    assert.deepEqual(checkTable({ columns: ['Option'], rows: [['Bus']] }), {
      kind: 'rejected',
      problems: ['the table has 1 columns, use 2 to 6', 'no row has a value after its label']
    });
  });

  it('ignores blank cells past the last column', () => {
    assert.deepEqual(checkTable({ columns: ['Option', 'Pros'], rows: [['Bus', 'Cheap', '']] }), { kind: 'drawn' });
  });

  it('is remembered with every cell, and names the values that were missing', () => {
    const memory = readStoredTable({ ...FAKE_COMPARISON_TABLE, rows: FAKE_COMPARISON_TABLE.rows.slice(-1) });
    assert.equal(
      memory,
      '[drew the table "Python containers and streams compared". Generator: Order=The order it yields, Repeats=Allowed, Lookup time=Not given, Best for=Not given]'
    );
  });

  it('forgets a rejected table', () => {
    assert.equal(readStoredTable({ columns: ['Option', 'Pros'], rows: [['Bus']] }), '');
  });
});
