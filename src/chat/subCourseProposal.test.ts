import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildSelectionProposal, readAnchorLabel, readStartProblem, readSuggestedTopic } from './subCourseProposal';

import type { ShellCourse } from '../platform/model';

const course = {
  id: 'g-split-custody',
  title: 'Split custody secret storage',
  modules: [
    { id: 'shares', n: 1, title: 'Splitting a secret', pack: { sections: [{ id: 'xor', title: 'XOR shares' }] } },
    { id: 'sealing', n: 2, title: 'Sealing with AES-GCM', pack: { sections: [{ id: 'ghash', title: 'GHASH' }] } }
  ]
} as unknown as ShellCourse;

describe('a sub-course offered from selected text', () => {
  it('anchors at the open module and section and keeps the selection as the quote', () => {
    const quote = 'GHASH multiplies each block by H in GF(2^128).';
    const proposal = buildSelectionProposal(course, { moduleId: 'sealing', sectionId: 'ghash' }, quote);
    assert.deepEqual(proposal, {
      topic: 'GHASH multiplies each block by H in GF(2^128)',
      parentCourseTitle: 'Split custody secret storage',
      anchor: { moduleId: 'sealing', sectionId: 'ghash', quote },
      moduleNumber: 2,
      moduleTitle: 'Sealing with AES-GCM',
      sectionTitle: 'GHASH'
    });
    if (!proposal) throw new Error('Expected a proposal');
    assert.equal(readAnchorLabel(proposal), 'module 2, “Sealing with AES-GCM” (GHASH)');
  });

  it('falls back to the first module, with no section, when the pane is closed', () => {
    const proposal = buildSelectionProposal(course, null, 'XOR');
    assert.deepEqual(proposal?.anchor, { moduleId: 'shares', quote: 'XOR' });
    assert.equal(proposal?.sectionTitle, undefined);
  });

  it('suggests the first sentence as the topic', () => {
    const quote = 'Every function is one of four types. The type is a contract with the runtime.';
    assert.equal(readSuggestedTopic(quote), 'Every function is one of four types');
  });

  it('suggests a short topic cut at a word boundary', () => {
    const long = `Shamir secret sharing ${'splits a key into shares '.repeat(6)}`;
    const topic = readSuggestedTopic(long);
    assert.ok(topic.length <= 80);
    assert.ok(long.startsWith(topic));
    assert.ok(!topic.endsWith(' '));
  });

  it('says plainly when the start is refused or rate limited', () => {
    assert.equal(readStartProblem({ kind: 'rejected', problem: 'That chat is not here.' }), 'That chat is not here.');
    assert.equal(
      readStartProblem({ kind: 'rate limited', retryAfterMs: 25 * 60_000 }),
      'You have started as many courses as allowed for now. Try again in 25 minutes.'
    );
  });
});
