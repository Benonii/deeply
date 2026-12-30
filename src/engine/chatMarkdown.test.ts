import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { LessonContext, NO_LESSON } from './lesson';
import { Markdown } from './md';
import { trimPartialMarkdown } from './partialMarkdown';
import { readProseBlocks } from './proseBlocks';

import type { LessonState } from '../types';

const lesson: LessonState = {
  ...NO_LESSON,
  courseId: 'python-generators',
  basePath: '/c/python-generators',
  terms: new Map([
    [
      'iterator',
      {
        id: 'iterator',
        term: 'iterator',
        definition: 'An object that hands out values one at a time.',
        moduleId: 'iterator-protocol',
        moduleNumber: 1,
        moduleTitle: 'The iterator protocol'
      }
    ]
  ])
};

function render(text: string): string {
  return renderToStaticMarkup(
    createElement(LessonContext.Provider, { value: lesson }, createElement(Markdown, { text }))
  );
}

describe('chat reply markdown', () => {
  it('renders a glossary mark and an inline definition as popover words', () => {
    const html = render('An [[iterator|iterator]] is not a [[thunk::a function that delays work until it is called]].');
    const popoverWords = html.match(/<span class="term-ref"><button type="button" class="term-ref-word"/g) ?? [];
    assert.equal(popoverWords.length, 2);
    assert.match(html, /aria-expanded="false"[^>]*>iterator<\/button>/);
    assert.match(html, /aria-expanded="false"[^>]*>thunk<\/button>/);
    assert.doesNotMatch(html, /\[\[|::/);
  });

  it('renders course marks, code and links inside bold and italic words', () => {
    const html = render(
      '“Layout” means **which [[object-store|object stores]] the database has**. *An [[iterator]] uses `next()`*. **See [the docs](https://docs.example).**'
    );
    assert.match(html, /<strong>which object stores the database has<\/strong>/);
    assert.match(html, /<em>An .*>iterator<\/button>.*<code class="ic">next\(\)<\/code><\/em>/);
    assert.match(html, /<strong>See <a href="https:\/\/docs\.example"[^>]*>the docs<\/a>\.<\/strong>/);
    assert.doesNotMatch(html, /\[\[|\]\]|\*|`/);
  });

  it('renders bold, code, links, lists and headings without raw markdown', () => {
    const html = render(
      '## Keys\nUse **API keys** with `fetch`:\n- one\n- [two](https://example.com)\n\n1. first\n2. second\n\n```js\nlet total = 1;\n```'
    );
    assert.match(html, /<h4 class="md-heading">Keys<\/h4>/);
    assert.match(html, /<strong>API keys<\/strong>/);
    assert.match(html, /<code class="ic">fetch<\/code>/);
    assert.match(html, /<ul><li>one<\/li><li><a href="https:\/\/example.com"/);
    assert.match(html, /<ol><li>first<\/li><li>second<\/li><\/ol>/);
    assert.match(html, /<pre class="md-code"><code><span class="tk-kw">let<\/span> total = /);
    assert.doesNotMatch(html, /\*\*|```|## /);
  });

  it('leaves a word plain when its glossary id is unknown', () => {
    assert.equal(render('[[missing|word]]'), '<p>word</p>');
  });
});

describe('prose blocks', () => {
  it('splits a paragraph from the list that follows it on the next line', () => {
    assert.deepEqual(readProseBlocks('Steps:\n- one\n- two'), [
      { kind: 'paragraph', text: 'Steps:' },
      { kind: 'unordered', entries: ['one', 'two'] }
    ]);
  });

  it('reads a table with a header row', () => {
    assert.deepEqual(readProseBlocks('| Gear pair | Stress |\n|---|---:|\n| 2nd | 207.9 MPa |\n| 3rd | 171.2 MPa |'), [
      {
        kind: 'table',
        header: ['Gear pair', 'Stress'],
        rows: [
          ['2nd', '207.9 MPa'],
          ['3rd', '171.2 MPa']
        ]
      }
    ]);
  });

  it('keeps one list across blank lines and joins indented lines to their entry', () => {
    assert.deepEqual(readProseBlocks('1. one\n   more\n\n2. two'), [
      { kind: 'ordered', entries: ['one more', 'two'], start: 1 }
    ]);
  });
});

describe('partial markdown while streaming', () => {
  it('hides an unfinished mark until it closes', () => {
    assert.equal(trimPartialMarkdown('A [[thunk::a function th'), 'A ');
    assert.equal(trimPartialMarkdown('An [[iter'), 'An ');
  });

  it('drops a dangling bold, code or emphasis opener', () => {
    assert.equal(trimPartialMarkdown('Use **API ke'), 'Use API ke');
    assert.equal(trimPartialMarkdown('call `fet'), 'call fet');
    assert.equal(trimPartialMarkdown('a *slow'), 'a slow');
    assert.equal(trimPartialMarkdown('* item with *slow'), '* item with slow');
  });

  it('shows a link label before its address arrives', () => {
    assert.equal(trimPartialMarkdown('see [the docs](https://exa'), 'see the docs');
  });

  it('hides a bare list or heading marker and keeps earlier lines', () => {
    assert.equal(trimPartialMarkdown('**Done.**\n-'), '**Done.**\n');
    assert.equal(trimPartialMarkdown('Intro\n##'), 'Intro\n');
  });

  it('leaves finished text and open code fences alone', () => {
    assert.equal(trimPartialMarkdown('Use **API keys** and `fetch`.'), 'Use **API keys** and `fetch`.');
    assert.equal(trimPartialMarkdown('```js\nlet a = *b'), '```js\nlet a = *b');
  });
});

describe('simplified markdown with runnable code', () => {
  it('renders a fenced block marked runnable as an editor with a Run button and keeps lines apart', () => {
    const html = render('Seal it:\n\n```python run=python\nkey = 1\nprint(key)\n```\n\n- one\n- two');
    assert.match(html, /class="runner"/);
    assert.match(html, />Run</);
    assert.match(html, /key = 1\nprint\(key\)/);
    assert.match(html, /<ul><li>one<\/li><li>two<\/li><\/ul>/);
    assert.doesNotMatch(html, /run=python/);
  });

  it('keeps a plain fenced block as a code block', () => {
    const html = render('```js\nlet total = 1;\nlet more = 2;\n```');
    assert.match(html, /<pre class="md-code">/);
    assert.equal(html.replace(/<[^>]+>/g, ''), 'let total = 1;\nlet more = 2;');
  });

  it('colors a fenced block by the language it names', () => {
    const python = render('```python\ndef seal(key):\n    # keep it\n    return "sealed"\n```');
    assert.match(python, /<span class="tk-kw">def<\/span> <span class="tk-fn">seal<\/span>/);
    assert.match(python, /<span class="tk-com"># keep it<\/span>/);
    assert.match(python, /<span class="tk-str">&quot;sealed&quot;<\/span>/);
    assert.doesNotMatch(render('```text\nreturn the key\n```'), /tk-/);
  });

  it('colors a fenced block that is still streaming in', () => {
    assert.match(render('```ts\nconst opening = ind'), /<span class="tk-kw">const<\/span> opening = ind/);
  });
});
