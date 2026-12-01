import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatQuoteForModel, readReplyStart } from './chatQuotes';

describe('readReplyStart', () => {
  it('names a quoted reply by its opening words, without term marks or markdown', () => {
    const replyText = '[[AES-GCM::a method for encrypting data]] combines **encryption** with an integrity check.';
    assert.equal(readReplyStart(replyText), 'AES-GCM combines encryption with an integrity check.');
  });

  it('cuts a long opening at eighty characters', () => {
    const start = readReplyStart(`${'word '.repeat(40)}end`);
    assert.ok(start.endsWith('…'));
    assert.ok(start.length <= 81);
  });
});

describe('formatQuoteForModel', () => {
  it('keeps a quote saved before quotes had a source as a plain quote line', () => {
    assert.equal(formatQuoteForModel({ text: 'yield hands back one value' }), '> yield hands back one value');
  });

  it('marks every line of a multi-line passage as quoted', () => {
    const text = formatQuoteForModel({ text: 'one\ntwo', note: '', origin: 'course', label: 'Module 1' });
    assert.equal(text, 'They quoted this from the course (Module 1):\n> one\n> two');
  });
});
