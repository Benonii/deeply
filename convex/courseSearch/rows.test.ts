import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pythonGeneratorsCourse } from '../lib/fixtures/pythonGenerators';
import { buildFakeEmbedding } from './embeddings';
import { fuseRankings } from './rank';
import { buildSearchRows, hashText, planIndexChanges } from './rows';

import type { CourseSource } from '../player/types';

const source: CourseSource = {
  title: pythonGeneratorsCourse.pack.title,
  tagline: pythonGeneratorsCourse.pack.tagline,
  summary: pythonGeneratorsCourse.pack.summary,
  map: pythonGeneratorsCourse.map,
  modules: pythonGeneratorsCourse.pack.modules
};

const sectionCount = source.modules.reduce((total, pack) => total + pack.sections.length, 0);

function cosine(left: number[], right: number[]): number {
  return left.reduce((total, leftValue, index) => total + leftValue * (right[index] ?? 0), 0);
}

describe('buildSearchRows', () => {
  const drafts = buildSearchRows(source);

  it('makes one overview row and one row per section', () => {
    assert.equal(drafts.filter((draft) => draft.kind === 'course').length, 1);
    assert.equal(drafts.filter((draft) => draft.kind === 'section').length, sectionCount);
  });

  it('keys every row uniquely and keeps the section location', () => {
    assert.equal(new Set(drafts.map((draft) => draft.rowKey)).size, drafts.length);
    const firstPack = source.modules[0];
    const firstSection = drafts.find((draft) => draft.kind === 'section');
    assert.equal(firstSection?.moduleNumber, firstPack?.n);
    assert.equal(firstSection?.sectionId, firstPack?.sections[0]?.id);
    assert.ok(firstSection?.text.startsWith(firstPack?.sections[0]?.title ?? '?'));
  });

  it('builds the same rows twice', () => {
    assert.deepEqual(buildSearchRows(source), drafts);
  });
});

describe('planIndexChanges', () => {
  const drafts = buildSearchRows(source);
  const stored = drafts.map((draft) => ({ rowKey: draft.rowKey, textHash: draft.textHash, hasEmbedding: true }));

  it('changes nothing when every row is stored and embedded', () => {
    assert.deepEqual(planIndexChanges(drafts, stored, true), { changed: [], removedKeys: [] });
  });

  it('rewrites a row whose text changed and removes a row that is gone', () => {
    const edited = drafts.map((draft, index) => (index === 1 ? { ...draft, textHash: hashText('new text') } : draft));
    const plan = planIndexChanges(edited.slice(0, -1), stored, true);
    assert.deepEqual(
      plan.changed.map((draft) => draft.rowKey),
      [drafts[1]?.rowKey]
    );
    assert.deepEqual(plan.removedKeys, [drafts.at(-1)?.rowKey]);
  });

  it('embeds stored rows that have no embedding only when embedding works', () => {
    const unembedded = stored.map((row) => ({ ...row, hasEmbedding: false }));
    assert.equal(planIndexChanges(drafts, unembedded, true).changed.length, drafts.length);
    assert.equal(planIndexChanges(drafts, unembedded, false).changed.length, 0);
  });
});

describe('fuseRankings', () => {
  it('ranks a row found by both searches above rows found by one', () => {
    assert.deepEqual(
      fuseRankings(
        [
          ['a', 'b', 'c'],
          ['d', 'c']
        ],
        3
      ),
      ['c', 'a', 'd']
    );
  });

  it('keeps only the limit', () => {
    assert.equal(fuseRankings([['a', 'b', 'c']], 2).length, 2);
  });
});

describe('buildFakeEmbedding', () => {
  it('scores shared words above unrelated text', () => {
    const query = buildFakeEmbedding('generator yield');
    assert.ok(
      cosine(query, buildFakeEmbedding('a generator pauses at each yield')) >
        cosine(query, buildFakeEmbedding('tables store rows'))
    );
  });
});
