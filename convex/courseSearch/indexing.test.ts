import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createMemoryDatabase } from '../lib/memoryDatabase.fixture';
import { applyIndexChanges, deleteCourseSearchRows } from './indexing';

import type { MutationCtx } from '../_generated/server';
import type { SearchRowDraft } from './types';

const courseId = 'secret-storage';
const ownerId = 'user-owner';

type EmbeddedDraft = SearchRowDraft & { embedding?: number[] };

interface IndexChanges {
  ownerId: string;
  courseId: string;
  rows: EmbeddedDraft[];
  removedKeys: string[];
}

const applyChanges = (
  applyIndexChanges as unknown as { _handler: (context: MutationCtx, changes: IndexChanges) => Promise<void> }
)._handler;

const createContext = () => createMemoryDatabase().context as unknown as MutationCtx;

const buildDraft = (rowKey: string, textHash: string): SearchRowDraft => ({
  rowKey,
  kind: 'section',
  title: rowKey,
  text: textHash,
  textHash
});

const readSummaryHashes = async (context: MutationCtx) => {
  const summary = await context.db.query('courseSearchSummaries').first();
  return summary?.rows.map((row) => [row.rowKey, row.textHash, row.hasEmbedding]);
};

describe('applyIndexChanges', () => {
  it('keeps the summary equal to the stored rows through adds, edits and removals', async () => {
    const context = createContext();
    const change = (rows: EmbeddedDraft[], removedKeys: string[]) =>
      applyChanges(context, { ownerId, courseId, rows, removedKeys });

    await change([buildDraft('first', 'old'), buildDraft('second', 'old')], []);
    await change([{ ...buildDraft('first', 'new'), embedding: [1] }], ['second']);

    assert.deepEqual(await readSummaryHashes(context), [['first', 'new', true]]);
    const rows = await context.db.query('courseSearchRows').collect();
    assert.deepEqual(
      rows.map((row) => [row.rowKey, row.textHash]),
      [['first', 'new']]
    );
  });

  it('summarizes rows that were stored before summaries existed', async () => {
    const context = createContext();
    await context.db.insert('courseSearchRows', { ...buildDraft('first', 'old'), ownerId, courseId });
    await applyChanges(context, { ownerId, courseId, rows: [], removedKeys: [] });
    assert.deepEqual(await readSummaryHashes(context), [['first', 'old', false]]);
  });

  it('removes the summary with the course rows', async () => {
    const context = createContext();
    await applyChanges(context, { ownerId, courseId, rows: [buildDraft('first', 'old')], removedKeys: [] });
    await deleteCourseSearchRows(context, courseId);
    assert.equal(await context.db.query('courseSearchSummaries').first(), null);
  });
});
