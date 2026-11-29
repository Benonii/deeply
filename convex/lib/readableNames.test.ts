import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { findNameProblem, splitNameWords } from './readableNames';

describe('splitNameWords', () => {
  it('splits every casing style', () => {
    assert.deepEqual(splitNameWords('encKey'), ['enc', 'key']);
    assert.deepEqual(splitNameWords('enc_key'), ['enc', 'key']);
    assert.deepEqual(splitNameWords('ENCRYPTION_KEY_LENGTH'), ['encryption', 'key', 'length']);
    assert.deepEqual(splitNameWords('parseHTTPResponse'), ['parse', 'http', 'response']);
    assert.deepEqual(splitNameWords('sha256Digest'), ['sha256', 'digest']);
  });
});

describe('findNameProblem', () => {
  it('flags the abbreviations from the key storage snippet', () => {
    for (const name of ['ct', 'enc_key', 'mac_key', 'a', 'b', 'out', 'err', 'open_'])
      assert.notEqual(findNameProblem(name), null, name);
  });

  it('accepts the rewritten names', () => {
    for (const name of [
      'ciphertext',
      'encryption_key',
      'authentication_key',
      'message_byte',
      'keystream',
      'tamper_error',
      'unseal',
      'nonce',
      'api_key',
      'AUTHENTICATION_TAG_LENGTH',
      'userId',
      '_',
      'x'
    ])
      assert.equal(findNameProblem(name), null, name);
  });

  it('flags names made only of vague words', () => {
    for (const name of ['out', 'data', 'result', 'value', 'dataItems', 'RESULTS'])
      assert.match(findNameProblem(name) ?? '', /vague: name what the value holds/, name);
  });

  it('accepts vague words next to a specific word', () => {
    for (const name of ['outputPath', 'requestData', 'SignedOut', 'isOutOfBounds', 'resultCount'])
      assert.equal(findNameProblem(name), null, name);
  });

  it('suggests a replacement', () => {
    assert.match(findNameProblem('reqCtx') ?? '', /request/);
  });
});
