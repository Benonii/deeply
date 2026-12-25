import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildTopicQuery, listTopicWords, mentionsEveryWord } from './topicWords';

describe('the words of a topic', () => {
  it('drops common words and punctuation, and keeps short names and other alphabets', () => {
    assert.deepEqual(listTopicWords('how a key is derived (KDF)'), ['key', 'derived', 'kdf']);
    assert.deepEqual(listTopicWords('AI in C++'), ['ai', 'c++']);
    assert.deepEqual(listTopicWords('ሥዕል'), ['ሥዕል']);
  });

  it('searches for each word as written and without its ending', () => {
    assert.equal(buildTopicQuery(['password', 'hashing']), 'password hashing hash');
  });

  it('matches other endings of a word, only when every word is there', () => {
    const text = 'A slow hash with a salt protects passwords.';
    assert.equal(mentionsEveryWord(text, ['password', 'hashing', 'salt']), true);
    assert.equal(mentionsEveryWord(text, ['password', 'rotation']), false);
  });

  it('matches a short word only as a whole word', () => {
    assert.equal(mentionsEveryWord('Containers maintain state', ['ai']), false);
    assert.equal(mentionsEveryWord('What AI does', ['ai']), true);
  });
});
