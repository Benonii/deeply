import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { listTopicWords, mentionsEveryWord } from './topicWords';

const mentionsTopic = (text: string, topic: string) => mentionsEveryWord(text, listTopicWords(topic));

describe('the words of a topic', () => {
  it('drops common words and punctuation, and keeps short names and other alphabets', () => {
    assert.deepEqual(listTopicWords('how a key is derived (KDF)'), ['key', 'derived', 'kdf']);
    assert.deepEqual(listTopicWords("the difference between C++ and Python's AI"), ['c++', 'python', 'ai']);
    assert.deepEqual(listTopicWords('ሥዕል'), ['ሥዕል']);
  });

  it('matches other endings of a word, only when every word is there', () => {
    assert.equal(mentionsTopic('A slow hash with a salt protects passwords.', 'password hashing with a salt'), true);
    assert.equal(mentionsTopic('Rotate the API key.', 'rotating API keys'), true);
    assert.equal(mentionsTopic('The cache answers a query.', 'caching queries'), true);
    assert.equal(mentionsTopic('An embedding turns text into a vector.', 'embeddings'), true);
    assert.equal(mentionsTopic('Embeddings place text in space.', 'embedding'), true);
    assert.equal(mentionsTopic('Join each string once.', 'strings'), true);
    assert.equal(mentionsTopic('A slow hash protects passwords.', 'password rotation'), false);
  });

  it('does not take a longer word for the topic word', () => {
    assert.equal(mentionsTopic('JavaScript has generics in TypeScript', 'Java generics'), false);
    assert.equal(mentionsTopic('Containers maintain state', 'AI'), false);
  });
});
