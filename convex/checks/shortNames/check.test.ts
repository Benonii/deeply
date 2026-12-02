import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { secretStorageMap } from '../../lib/fixtures/secretStorageMap';
import { passwordsToKeysModule } from '../../lib/fixtures/secretStorageModules';
import { findTitleProblem } from '../../lib/titles';
import { shortNamesCheck } from './check';

const checkTitle = (title: string) =>
  shortNamesCheck.run({ pack: { ...passwordsToKeysModule, title }, map: secretStorageMap });

describe('check short-names', () => {
  it('passes a short module title with one idea', async () => {
    assert.equal((await checkTitle('Locking an API key')).pass, true);
  });

  it('fails a title that lists subtopics after a colon', async () => {
    const outcome = await checkTitle('Locking one API key: AEAD, nonces and public keys');
    assert.equal(outcome.pass, false);
    assert.match(outcome.fixNote, /rename the module/);
  });

  it('fails a title over the length limit', async () => {
    const outcome = await checkTitle('How password managers derive many keys from one master password safely');
    assert.equal(outcome.pass, false);
    assert.match(outcome.problems[0].message, /characters/);
  });

  it('allows a colon that introduces one idea', () => {
    assert.equal(findTitleProblem('Hashing: slow on purpose', 48), null);
  });
});
