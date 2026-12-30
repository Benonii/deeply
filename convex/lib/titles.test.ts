import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readCourseChatTitle, readWrittenTitle } from './titles';

describe('chat names', () => {
  it('cleans up a written name', () => {
    assert.equal(
      readWrittenTitle('"Wrapping a key in the browser."\nIt covers keys.'),
      'Wrapping a key in the browser'
    );
    assert.equal(readWrittenTitle('**Web components**'), 'Web components');
  });

  it('refuses an empty answer, no topic, and a sentence', () => {
    assert.equal(readWrittenTitle('  '), null);
    assert.equal(readWrittenTitle('NONE.'), null);
    assert.equal(readWrittenTitle('This chat is about how a browser wraps a key with another key'), null);
  });

  it('drops the brand from a course title', () => {
    assert.equal(readCourseChatTitle({ title: 'AES-GCM internals, Deeply' }), 'AES-GCM internals');
    assert.equal(readCourseChatTitle({ schemaVersion: 2 }), null);
  });
});
