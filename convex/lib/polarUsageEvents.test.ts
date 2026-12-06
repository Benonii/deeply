import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildUsageEvents, isUsageWindowClosed, readUsageWindowStartAt } from './polarUsageEvents';
import { splitUsageIntoBatches, USAGE_SETTLE_MS, USAGE_WINDOW_MS } from './polarUsageEvents';

import type { Id } from '../_generated/dataModel';

const windowStartAt = Date.UTC(2026, 11, 6, 16, 45);

function usageRow(rowNumber: number, userId: string, retailMicros: number) {
  return { id: `usage${rowNumber}` as Id<'usage'>, userId, retailMicros };
}

describe('readUsageWindowStartAt', () => {
  it('puts a row in the fifteen minute window it was written in', () => {
    assert.equal(readUsageWindowStartAt(windowStartAt + 14 * 60 * 1000 + 59_999), windowStartAt);
    assert.equal(readUsageWindowStartAt(windowStartAt + USAGE_WINDOW_MS), windowStartAt + USAGE_WINDOW_MS);
  });
});

describe('isUsageWindowClosed', () => {
  it('waits for late writes to settle before a window is sent', () => {
    const windowEndAt = windowStartAt + USAGE_WINDOW_MS;
    assert.equal(isUsageWindowClosed(windowStartAt, windowEndAt), false);
    assert.equal(isUsageWindowClosed(windowStartAt, windowEndAt + USAGE_SETTLE_MS), true);
  });
});

describe('buildUsageEvents', () => {
  const rows = [usageRow(1, 'userA', 1200), usageRow(2, 'userB', 300), usageRow(3, 'userA', 800)];

  it('sends one event per user with the summed retail micros', async () => {
    const usages = await buildUsageEvents({ windowStartAt, rows });
    assert.deepEqual(
      usages.map((usage) => [usage.event.external_customer_id, usage.event.metadata.retail_micros, usage.rowIds]),
      [
        ['userA', 2000, ['usage1', 'usage3']],
        ['userB', 300, ['usage2']]
      ]
    );
    assert.ok(usages.every((usage) => usage.event.name === 'deeply_usage'));
  });

  it('gives the same rows the same external id whatever their order', async () => {
    const first = await buildUsageEvents({ windowStartAt, rows });
    const reordered = await buildUsageEvents({ windowStartAt, rows: [...rows].reverse() });
    const readExternalIDs = (usages: typeof first) => usages.map((usage) => usage.event.external_id).sort();
    assert.deepEqual(readExternalIDs(first), readExternalIDs(reordered));
  });

  it('gives a different set of rows a different external id', async () => {
    const [before] = await buildUsageEvents({ windowStartAt, rows: [rows[1]] });
    const [after] = await buildUsageEvents({ windowStartAt, rows: [rows[1], usageRow(4, 'userB', 5)] });
    assert.notEqual(before.event.external_id, after.event.external_id);
  });
});

describe('splitUsageIntoBatches', () => {
  it('keeps every usage and caps each batch', async () => {
    const manyRows = Array.from({ length: 5 }, (_, rowNumber) => usageRow(rowNumber, `user${rowNumber}`, 1));
    const usages = await buildUsageEvents({ windowStartAt, rows: manyRows });
    assert.deepEqual(
      splitUsageIntoBatches(usages, 2).map((batch) => batch.length),
      [2, 2, 1]
    );
  });
});
