import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readEditChange, readEditPlace, readEditSummary } from './courseEdits';

import type { LegacySavedEditOutcome, SavedEditOutcome } from '../../convex/edits/types';

const legacyRewrite: LegacySavedEditOutcome = {
  kind: 'saved',
  editId: 'edit-1',
  moduleId: 'keys',
  moduleTitle: 'Keys',
  reason: 'The learner asked for HKDF.',
  change: {
    where: 'Keys · HKDF',
    before: 'One strong secret.\n\nHKDF has two stages.',
    after: 'One strong secret.\n\nHKDF has two stages: extract and expand.\n\nThe HMAC building block.'
  }
};

describe('a course edit card', () => {
  it('reads a card saved before edits carried their blocks as a diff of its paragraphs', () => {
    const change = readEditChange(legacyRewrite);
    assert.equal(change.kind, 'section');
    assert.equal(readEditSummary(legacyRewrite), 'Added 1 paragraph, changed 1 sentence');
    assert.equal(readEditPlace(legacyRewrite), null);
  });

  it('reads an old add_example card as the added paragraphs', () => {
    const change = readEditChange({
      ...legacyRewrite,
      change: { where: 'Keys', before: '', after: 'First.\n\nSecond.' }
    });
    assert.equal(change.kind === 'example' && change.blocks.length, 2);
  });

  it('points View in course at the edited block of the edited module', () => {
    const saved: SavedEditOutcome = {
      kind: 'saved',
      summary: 'Added 1 paragraph',
      reason: 'An example helps.',
      editId: 'edit-2',
      moduleId: 'keys',
      moduleNumber: 3,
      moduleTitle: 'Keys',
      change: {
        kind: 'example',
        where: 'Keys · HKDF',
        location: { moduleId: 'keys', sectionId: 'hkdf', blockIndex: 4 },
        sectionTitle: 'HKDF',
        previousText: 'HKDF has two stages.',
        blocks: [{ type: 'p', text: 'For example.' }]
      }
    };
    assert.deepEqual(readEditPlace(saved), { moduleNumber: 3, moduleId: 'keys', sectionId: 'hkdf', blockIndex: 4 });
    const inQuiz = { ...saved.change, location: { ...saved.change.location, blockIndex: null, isInQuiz: true } };
    assert.equal(readEditPlace({ ...saved, change: inQuiz })?.isInQuiz, true);
    assert.equal(readEditSummary(saved), 'Added 1 paragraph');
  });
});
