import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { runCodeSamples } from './codeSampleRunner';
import { PYODIDE_VERSION } from './pythonRuntime';

const PASSWORD_HASHING_SAMPLE = `import hashlib

password = b"correct horse battery staple"
salt = b"per-user-salt-16"
key = hashlib.pbkdf2_hmac("sha256", password, salt, 600_000)
print(key.hex())
`;

describe('running code samples in the browser runtime', () => {
  it('derives a PBKDF2 key with the standard library, byte for byte what CPython prints', async () => {
    const [run] = await runCodeSamples([{ language: 'python', code: PASSWORD_HASHING_SAMPLE }]);
    assert.equal(run.errorLine, undefined, run.stderr);
    assert.equal(run.stdout, 'd9d7acccea2a123da1df03cf134ba002efcaf9855eee536bba50a950b8f95fbd\n');
  });

  it('matches CPython for a long password, a bytearray salt and a custom key length', async () => {
    const code = "import hashlib\nprint(hashlib.pbkdf2_hmac('sha512', b'x' * 200, bytearray(b'salt'), 3, 100).hex())";
    const [run] = await runCodeSamples([{ language: 'python', code }]);
    assert.equal(
      run.stdout.trim(),
      '7e06f7557aae6057f38260ec33f67b9675bebccb8b17931386629a07d32149d2378b0cb294a152173818b94281c3db47d169e538b02deb3f2457884f1a3e04d9bb1483b5d4b099a9cd7dc62ecd1571c5202ef332fa3d60725bf6bff97d4906385f8c0cbe'
    );
  });

  it('reports the last traceback line of a sample that raises, as the reader shows it', async () => {
    const [run] = await runCodeSamples([
      { language: 'python', code: 'import threading\nthreading.Thread(target=print).start()' }
    ]);
    assert.equal(run.errorLine, "RuntimeError: can't start new thread");
  });

  it('runs JavaScript with the globals a browser worker has and nothing from Node', async () => {
    const [printed, raised] = await runCodeSamples([
      {
        language: 'javascript',
        code: "const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('a'));\nconsole.log(digest.byteLength, { ok: true });"
      },
      { language: 'javascript', code: 'console.log(process.version);' }
    ]);
    assert.equal(printed.stdout, '32 {"ok":true}\n');
    assert.equal(printed.errorLine, undefined);
    assert.equal(raised.errorLine, 'ReferenceError: process is not defined');
  });

  it('runs TypeScript after stripping its types, and fails a TypeScript sample that is broken', async () => {
    const [printed, misspelled, unparsable] = await runCodeSamples([
      {
        language: 'typescript',
        code: 'interface Point { x: number }\nconst point: Point = { x: 2 };\nenum Size { Small = 1 }\nconsole.log(point.x as number, Size.Small);'
      },
      { language: 'typescript', code: 'const total: number = 1;\nconsole.log(totl);' },
      { language: 'typescript', code: 'const total: = 1;' }
    ]);
    assert.equal(printed.errorLine, undefined);
    assert.equal(printed.stdout, '2 1\n');
    assert.equal(misspelled.errorLine, 'ReferenceError: totl is not defined');
    assert.match(unparsable.errorLine ?? '', /^SyntaxError: Unexpected token/);
  });

  it('pins the same Pyodide release the reader downloads', () => {
    const manifest = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
    assert.equal(manifest.dependencies.pyodide, PYODIDE_VERSION);
  });
});
