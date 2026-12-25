import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { iteratorProtocolModule } from '../lib/fixtures/pythonGeneratorsModules';
import { listChangedQuestionIds } from './answers';
import { summarizeChange } from './changeSummary';
import { splitSection } from './sectionSplit';

import type { SplitSectionInput } from './types';

const openTwoCalls = { pack: iteratorProtocolModule, sectionId: 'two-calls' };

const split = (input: Partial<SplitSectionInput>) =>
  splitSection(openTwoCalls, {
    moveBlocks: [2, 3],
    newTitle: 'The loop by hand',
    reason: 'The section runs too long.',
    ...input
  });

const expectSplit = (input: Partial<SplitSectionInput>) => {
  const build = split(input);
  if (build.kind !== 'built') throw new Error(build.problem);
  return build;
};

const expectRefused = (input: Partial<SplitSectionInput>) => {
  const build = split(input);
  if (build.kind !== 'refused') throw new Error('Expected a refused split');
  return build.problem;
};

describe('split_section', () => {
  it('moves the named blocks, unchanged, into a new section right after the old one', () => {
    const { pack, change } = expectSplit({});
    const [twoCalls, runningOut] = iteratorProtocolModule.sections;
    assert.deepEqual(
      pack.sections.map((section) => section.id),
      ['two-calls', 'the-loop-by-hand', 'running-out']
    );
    assert.deepEqual(pack.sections[0]?.blocks, twoCalls?.blocks.slice(0, 1));
    assert.deepEqual(pack.sections[1]?.blocks, twoCalls?.blocks.slice(1));
    assert.deepEqual(pack.sections[1]?.conceptIds, ['iterable']);
    assert.deepEqual(pack.sections[2], runningOut);
    assert.equal(summarizeChange(change), 'Moved 1 code sample and 1 callout into a new section');
    assert.equal(change.location.sectionId, 'the-loop-by-hand');
    assert.deepEqual(listChangedQuestionIds(iteratorProtocolModule, pack), []);
  });

  it('gives the new section an id and a title no other section has', () => {
    const { pack } = expectSplit({ newTitle: 'Running out' });
    assert.equal(pack.sections[1]?.id, 'running-out-2');
    assert.match(expectRefused({ newTitle: 'two calls, not one' }), /already has a section called/);
  });

  it('refuses a block that is not there or a split that empties the section, and lists the blocks', () => {
    assert.match(expectRefused({ moveBlocks: [3, 4] }), /no block 4 to move\.[\s\S]*block 1 \(p\): Lists, dicts/);
    assert.match(expectRefused({ moveBlocks: [1, 2, 3] }), /leave at least one block[\s\S]*block 3 \(callout\)/);
    assert.match(expectRefused({ section: 'closures' }), /no section "closures"/);
  });
});
