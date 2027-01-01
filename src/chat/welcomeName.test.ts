import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readGreetingName } from './welcomeName';

describe('the name in the home greeting', () => {
  it('is the first name', () => assert.equal(readGreetingName(' Sam  Rivers '), 'Sam'));

  it('is the whole name when it starts with an article', () => {
    assert.equal(readGreetingName('The Quiet Otter'), 'The Quiet Otter');
  });

  it('is missing when the account has no name', () => {
    assert.equal(readGreetingName('  '), null);
    assert.equal(readGreetingName(undefined), null);
  });
});
