import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pythonGeneratorsMap } from '../../lib/fixtures/pythonGeneratorsMap';
import { passwordsToKeysModule } from '../../lib/fixtures/secretStorageModules';
import { jargonCheck } from './check';
import { jargonExamples } from './examples';
import type { ColdReaderWord } from '../submissionSchema';
import type { ModulePack } from '../../lib/courseSchema';

const check = (pack: ModulePack, coldReaderWords?: ColdReaderWord[]) =>
  jargonCheck.run({ pack, map: pythonGeneratorsMap, submission: { coldReaderWords } });

describe('check 5, jargon', () => {
  it('passes when every listed word is marked and defined', async () => {
    const checkResult = await check(jargonExamples.pack, jargonExamples.passing);
    assert.equal(checkResult.pass, true);
    assert.deepEqual(checkResult.problems, []);
  });

  it('fails a listed word with no glossary entry', async () => {
    const checkResult = await check(jargonExamples.pack, jargonExamples.failingUndefined);
    assert.equal(checkResult.pass, false);
    assert.equal(checkResult.problems.length, 1);
    assert.match(checkResult.problems[0].message, /"comprehension" has no glossary entry/);
    assert.match(checkResult.fixNote, /add a glossary entry for it and mark it \[\[comprehension\]\]/);
  });

  it('fails a defined word that is never marked in the text', async () => {
    const checkResult = await check(jargonExamples.definedButUnmarkedPack, jargonExamples.failingUnmarked);
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.problems[0].message, /"cursor" is defined but never marked in the text/);
  });

  it('counts a word as covered when it is the display form of a mark that points at a glossary entry', async () => {
    const pack: ModulePack = {
      ...jargonExamples.pack,
      glossary: [
        { id: 'overfitting', term: 'overfitting', definition: 'Learning the training data too closely.' },
        { id: 'csrf-token', term: 'CSRF token', definition: 'A secret value the server puts in its own forms.' }
      ],
      sections: [
        {
          id: 'lesson',
          title: 'Lesson',
          blocks: [{ type: 'p', text: 'The model [[overfitting|overfits]]. Send a [[csrf-token]] with the form.' }]
        }
      ]
    };
    const checkResult = await check(pack, [
      { word: 'overfits', where: 'lesson' },
      { word: 'CSRF', where: 'lesson' },
      { word: 'CSRF token', where: 'lesson' },
      { word: 'overfitting', where: 'lesson' }
    ]);
    assert.deepEqual(checkResult.problems, []);
  });

  it('still fails a word that only shares letters with a glossary term', async () => {
    const pack: ModulePack = {
      ...jargonExamples.pack,
      glossary: [{ id: 'shard', term: 'shard', definition: 'One part of a dataset on its own server.' }],
      sections: [{ id: 'lesson', title: 'Lesson', blocks: [{ type: 'p', text: 'Each [[shard]] uses sharding keys.' }] }]
    };
    const checkResult = await check(pack, [{ word: 'sharding', where: 'lesson' }]);
    assert.match(checkResult.problems[0].message, /"sharding" has no glossary entry/);
  });

  it('fails when no word list was submitted', async () => {
    const checkResult = await check(jargonExamples.pack, undefined);
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.fixNote, /list every word a newcomer would not know/);
  });

  it('passes a word inside a popover that the definition explains in place', async () => {
    const checkResult = await check(passwordsToKeysModule, [{ word: 'HMAC', where: 'glossary:hkdf' }]);
    assert.deepEqual(checkResult.problems, []);
  });

  it('fails a word inside a popover that the definition leaves unexplained', async () => {
    const pack: ModulePack = {
      ...passwordsToKeysModule,
      glossary: (passwordsToKeysModule.glossary ?? []).map((term) =>
        term.id === 'hkdf' ? { ...term, definition: 'A fast key derivation function built on HMAC.' } : term
      )
    };
    const checkResult = await check(pack, [{ word: 'HMAC', where: 'glossary:hkdf' }]);
    assert.equal(checkResult.pass, false);
    assert.deepEqual(checkResult.problems, [
      { where: 'passwords-to-keys/glossary hkdf', message: 'the popover for "HKDF" uses "HMAC" without explaining it' }
    ]);
    assert.match(checkResult.fixNote, /explain it in a few plain words inside that definition/);
  });
});
