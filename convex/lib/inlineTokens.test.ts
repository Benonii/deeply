import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readInlineTokens } from './inlineTokens';

describe('inline marks', () => {
  it('reads a term mark with its own display word', () => {
    assert.deepEqual(readInlineTokens('all [[iterable|iterables]] here'), [
      { kind: 'text', text: 'all ' },
      { kind: 'term', termId: 'iterable', text: 'iterables' },
      { kind: 'text', text: ' here' }
    ]);
  });

  it('reads an inline definition mark with its own definition', () => {
    assert.deepEqual(readInlineTokens('a [[thunk::a function that waits]] here'), [
      { kind: 'text', text: 'a ' },
      { kind: 'definition', text: 'thunk', definition: 'a function that waits' },
      { kind: 'text', text: ' here' }
    ]);
  });

  it('reads a bare term mark', () => {
    assert.deepEqual(readInlineTokens('[[iterator]]'), [{ kind: 'term', termId: 'iterator', text: 'iterator' }]);
  });

  it('strips a citation to a placeholder carrying its source id', () => {
    assert.deepEqual(readInlineTokens('raises StopIteration[^py-glossary].'), [
      { kind: 'text', text: 'raises StopIteration' },
      { kind: 'citation', text: 'py-glossary' },
      { kind: 'text', text: '.' }
    ]);
  });

  it('leaves double brackets inside inline code alone', () => {
    assert.deepEqual(readInlineTokens('call `frame[[0]]` on it'), [
      { kind: 'text', text: 'call ' },
      { kind: 'code', text: 'frame[[0]]' },
      { kind: 'text', text: ' on it' }
    ]);
  });

  it('keeps the version 1 marks it already read', () => {
    assert.deepEqual(readInlineTokens('a **bold** and *thin* and [a link](https://example.com) end'), [
      { kind: 'text', text: 'a ' },
      { kind: 'bold', text: 'bold' },
      { kind: 'text', text: ' and ' },
      { kind: 'emphasis', text: 'thin' },
      { kind: 'text', text: ' and ' },
      { kind: 'link', text: 'a link', href: 'https://example.com' },
      { kind: 'text', text: ' end' }
    ]);
  });

  it('leaves text with no marks as one run', () => {
    assert.deepEqual(readInlineTokens('plain words [not a mark] still plain'), [
      { kind: 'text', text: 'plain words [not a mark] still plain' }
    ]);
  });

  it('reads a link to a chat in the app as a link', () => {
    assert.deepEqual(readInlineTokens('See [Module 2 of Generators](/chat/abc123?m=2).'), [
      { kind: 'text', text: 'See ' },
      { kind: 'link', text: 'Module 2 of Generators', href: '/chat/abc123?m=2' },
      { kind: 'text', text: '.' }
    ]);
  });

  it('reads a link with a space, line break or invisible space around its address', () => {
    for (const gap of [' ', '\n', '\u200B']) {
      assert.deepEqual(readInlineTokens(`[The section](${gap}/chat/abc123?m=3${gap}) explains it.`), [
        { kind: 'link', text: 'The section', href: '/chat/abc123?m=3' },
        { kind: 'text', text: ' explains it.' }
      ]);
    }
  });

  it('keeps bold and italic whole around each other and around code with stars', () => {
    assert.deepEqual(readInlineTokens('**a *b* c**'), [{ kind: 'bold', text: 'a *b* c' }]);
    assert.deepEqual(readInlineTokens('*a **b** c*'), [{ kind: 'emphasis', text: 'a **b** c' }]);
    assert.deepEqual(readInlineTokens('***both***'), [{ kind: 'bold', text: '*both*' }]);
    assert.deepEqual(readInlineTokens('**`**kwargs` collects names**'), [
      { kind: 'bold', text: '`**kwargs` collects names' }
    ]);
  });

  it('leaves stars used as a times sign alone', () => {
    assert.deepEqual(readInlineTokens('2 * 3 * 4'), [{ kind: 'text', text: '2 * 3 * 4' }]);
  });

  it('drops marks from the words of a link, a term and a definition', () => {
    assert.deepEqual(readInlineTokens('[**How** [[iterator|iterators]] use `next()`](/chat/abc)'), [
      { kind: 'link', text: 'How iterators use next()', href: '/chat/abc' }
    ]);
    assert.deepEqual(readInlineTokens('[[store|`stores`]]'), [{ kind: 'term', termId: 'store', text: 'stores' }]);
    assert.deepEqual(readInlineTokens('[[`await`::waits for *one* promise]]'), [
      { kind: 'definition', text: 'await', definition: 'waits for one promise' }
    ]);
  });

  it('reads a definition with brackets in it and one that also names a term', () => {
    assert.deepEqual(readInlineTokens('[[index::the 0 in list[0]]] and [[store|stores::named places]]'), [
      { kind: 'definition', text: 'index', definition: 'the 0 in list[0]' },
      { kind: 'text', text: ' and ' },
      { kind: 'definition', text: 'stores', definition: 'named places' }
    ]);
  });

  it('leaves nested lists of numbers alone', () => {
    assert.deepEqual(readInlineTokens('[[1, 2], [3, 4]]'), [{ kind: 'text', text: '[[1, 2], [3, 4]]' }]);
  });

  it('leaves a link to any other app path as plain text', () => {
    assert.deepEqual(readInlineTokens('[settings](/settings)'), [{ kind: 'text', text: '[settings](/settings)' }]);
  });
});
