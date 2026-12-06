import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { tokenize } from './tokenize';

const readColored = (code: string, lang: string): string[] =>
  tokenize(code, lang)
    .filter((token) => token.className !== null)
    .map((token) => `${token.className} ${token.text}`);

const SEAL_EXAMPLE = [
  'SECRET = b"server-only-secret"  # never leaves the server',
  '',
  'def first_difference(left, right):',
  '    index = 0',
  '    while index < len(left) and left[index] == right[index]:',
  '        index += 1',
  '    return index'
].join('\n');

describe('tokenize', () => {
  it('keeps every character of the code, in order', () => {
    const code = 'def f(x):\n    return f"{x}!"  # done\n';
    assert.equal(
      tokenize(code, 'python')
        .map((token) => token.text)
        .join(''),
      code
    );
  });

  it('colors the Python keywords, builtins, bytes strings and comments of an HMAC example', () => {
    assert.deepEqual(readColored(SEAL_EXAMPLE, 'python'), [
      'tk-str b"server-only-secret"',
      'tk-com # never leaves the server',
      'tk-kw def',
      'tk-fn first_difference',
      'tk-num 0',
      'tk-kw while',
      'tk-fn len',
      'tk-kw and',
      'tk-num 1',
      'tk-kw return'
    ]);
  });

  it('reads Python string prefixes and triple quotes as one string', () => {
    const code = 'a = f"{x}"\nb = r\'\\d+\'\nc = """one\n"two"\nthree"""\nd = rb"raw"';
    assert.deepEqual(
      readColored(code, 'py').filter((token) => token.startsWith('tk-str')),
      ['tk-str f"{x}"', "tk-str r'\\d+'", 'tk-str """one\n"two"\nthree"""', 'tk-str rb"raw"']
    );
  });

  it('colors an unfinished Python string to the end of the line while it is typed', () => {
    assert.deepEqual(readColored('name = "Ada\nprint(name)', 'python'), ['tk-str "Ada', 'tk-fn print']);
  });

  it('colors Python decorators, numbers and None, True and False', () => {
    assert.deepEqual(
      readColored('@functools.cache\ndef f():\n    return [None, True, False, 0x1F, 2.5e3, 3j]', 'python'),
      [
        'tk-fn @functools.cache',
        'tk-kw def',
        'tk-fn f',
        'tk-kw return',
        'tk-kw None',
        'tk-kw True',
        'tk-kw False',
        'tk-num 0x1F',
        'tk-num 2.5e3',
        'tk-num 3j'
      ]
    );
  });

  it('leaves a Python name that only contains a keyword uncolored', () => {
    assert.deepEqual(readColored('format_value = information', 'python'), []);
  });

  it('colors JavaScript the way it always did', () => {
    assert.deepEqual(readColored('const total = await ctx.db.get(id); // read', 'javascript'), [
      'tk-kw const',
      'tk-kw await',
      'tk-ctx ctx',
      'tk-ctx db',
      'tk-fn get',
      'tk-com // read'
    ]);
  });

  it('colors TypeScript types apart from keywords, functions and names', () => {
    const code =
      'function intToBytes(integer: bigint, length: number): Uint8Array {\n  const items: Array<bigint> = [0x1Fn, 10n];\n}';
    assert.deepEqual(readColored(code, 'ts'), [
      'tk-kw function',
      'tk-fn intToBytes',
      'tk-type bigint',
      'tk-type number',
      'tk-type Uint8Array',
      'tk-kw const',
      'tk-type Array',
      'tk-type bigint',
      'tk-num 0x1Fn',
      'tk-num 10n'
    ]);
  });

  it('leaves constants in capitals uncolored', () => {
    assert.deepEqual(readColored('const FIELD_PRIME = 7n;', 'ts'), ['tk-kw const', 'tk-num 7n']);
  });

  it('finishes quickly on an unclosed string full of backslashes', () => {
    const startedAt = Date.now();
    tokenize(`const pattern = "${'\\\\'.repeat(40)}x`, 'ts');
    assert.ok(Date.now() - startedAt < 200);
  });

  it('colors shell commands, keywords, variables, strings and comments', () => {
    assert.deepEqual(
      readColored(`# install\nnpm install --save-dev "$PACKAGE" && echo \${HOME}\nif [ -f x ]; then cat x; fi`, 'bash'),
      [
        'tk-com # install',
        'tk-fn npm',
        'tk-str "$PACKAGE"',
        'tk-fn echo',
        `tk-ctx \${HOME}`,
        'tk-kw if',
        'tk-kw then',
        'tk-kw fi'
      ]
    );
  });

  it('does not read a # inside a shell word as a comment', () => {
    assert.deepEqual(readColored('echo a#b', 'sh'), ['tk-fn echo']);
  });

  it('tells JSON keys from string values', () => {
    assert.deepEqual(readColored('{ "name": "Ada", "age": 36, "admin": false, "boss": null }', 'json'), [
      'tk-fn "name"',
      'tk-str "Ada"',
      'tk-fn "age"',
      'tk-num 36',
      'tk-fn "admin"',
      'tk-kw false',
      'tk-fn "boss"',
      'tk-kw null'
    ]);
  });

  it('colors SQL keywords in any case', () => {
    assert.deepEqual(readColored("SELECT count(*) from users WHERE name = 'O''Neil' -- one", 'sql'), [
      'tk-kw SELECT',
      'tk-fn count',
      'tk-kw from',
      'tk-kw WHERE',
      "tk-str 'O''Neil'",
      'tk-com -- one'
    ]);
  });

  it('leaves plain text uncolored', () => {
    assert.deepEqual(readColored('if you return for more, print it', 'text'), []);
  });
});
