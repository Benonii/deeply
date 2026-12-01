import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { iteratorProtocolModule, writingGeneratorsModule } from './fixtures/pythonGeneratorsModules';
import { decidePackReplacement } from './modulePackReplacement';

describe('replacing one stored module pack', () => {
  it('replaces a ready module with a valid pack of the same module', () => {
    const stored = { status: 'ready', pack: iteratorProtocolModule };
    assert.deepEqual(decidePackReplacement(stored, { ...iteratorProtocolModule, minutes: 30 }), { status: 'replace' });
  });

  it('refuses a module that does not exist or is not ready', () => {
    assert.deepEqual(decidePackReplacement(null, iteratorProtocolModule), { status: 'unknownModule' });
    assert.deepEqual(decidePackReplacement({ status: 'writing' }, iteratorProtocolModule), {
      status: 'moduleNotReady'
    });
  });

  it('refuses a pack that breaks the module pack schema', () => {
    const replacement = decidePackReplacement(
      { status: 'ready', pack: iteratorProtocolModule },
      { ...iteratorProtocolModule, sections: 'none' }
    );
    assert.equal(replacement.status, 'invalidPack');
  });

  it('refuses a pack written for a different module', () => {
    assert.deepEqual(
      decidePackReplacement({ status: 'ready', pack: iteratorProtocolModule }, writingGeneratorsModule),
      { status: 'differentModule', storedId: iteratorProtocolModule.id, givenId: writingGeneratorsModule.id }
    );
  });
});
