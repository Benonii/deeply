import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pythonGeneratorsMap } from '../../lib/fixtures/pythonGeneratorsMap';
import { iteratorProtocolModule, writingGeneratorsModule } from '../../lib/fixtures/pythonGeneratorsModules';
import { readableNamesCheck, findUnreadableNames } from './check';
import { findDeclaredNames } from './declaredNames';
import * as examples from './examples';
import type { ModulePack } from '../../lib/courseSchema';

const { readableNamesExamples } = examples;

const check = (pack: ModulePack) => readableNamesCheck.run({ pack, map: pythonGeneratorsMap });

const flaggedNames = (code: string, lang: string) => findUnreadableNames(code, lang).map(({ name }) => name);

describe('readable names', () => {
  it('runs in the code stage and blocks the module', () => {
    assert.equal(readableNamesCheck.stage, 'code');
    assert.equal(readableNamesCheck.checkId, 'readable-names');
  });

  it('fails the sealed-box snippet on its secret-key, public-key and ephemeral abbreviations', () => {
    assert.deepEqual(
      [...new Set(flaggedNames(examples.sealedBoxOriginal, 'python'))].sort(),
      [...examples.sealedBoxFlagged].sort()
    );
  });

  it('fails the original key-storage snippet on every abbreviated name', async () => {
    assert.deepEqual(
      [...flaggedNames(examples.keyStorageOriginal, 'python')].sort(),
      [...readableNamesExamples.keyStorageFlagged].sort()
    );
    const checkResult = await check(readableNamesExamples.keyStorageFailing);
    assert.equal(checkResult.pass, false);
    assert.equal(checkResult.problems.length, readableNamesExamples.keyStorageFlagged.length);
    assert.equal(checkResult.problems[0].where, 'worked-example/seal.py');
    assert.match(checkResult.fixNote, /code block 1 \(worked-example\/seal\.py\)/);
    assert.match(checkResult.fixNote, /rename ct \("ct" in "ct" is abbreviated: use ciphertext\)/);
    assert.match(
      checkResult.fixNote,
      /rename enc_key \("enc" in "enc_key" is abbreviated: use encryption or encoded\)/
    );
    assert.match(checkResult.fixNote, /rename open_ \("open_" dodges a built-in/);
    for (const name of readableNamesExamples.keyStorageFlagged)
      assert.match(checkResult.fixNote, new RegExp(`rename ${name} `));
  });

  it('passes the rewritten key-storage snippet', async () => {
    assert.deepEqual(flaggedNames(examples.keyStorageRewritten, 'python'), []);
    const checkResult = await check(readableNamesExamples.keyStoragePassing);
    assert.equal(checkResult.pass, true);
    assert.equal(checkResult.fixNote, '');
  });

  it('never flags library calls and attributes', () => {
    const declared = findDeclaredNames(examples.keyStorageOriginal, 'python').map(({ name }) => name);
    for (const libraryName of ['hmac', 'new', 'to_bytes', 'digest', 'hashlib', 'sha256', 'compare_digest'])
      assert.equal(declared.includes(libraryName), false, libraryName);
    assert.deepEqual(flaggedNames('fmt.Println(os.Args)\nargumentCount := strconv.Itoa(len(os.Args))', 'go'), []);
  });

  it('flags abbreviated TypeScript names and passes the rewrite', () => {
    assert.deepEqual(flaggedNames(examples.typescriptFailing, 'ts'), readableNamesExamples.typescriptFlagged);
    assert.deepEqual(flaggedNames(examples.typescriptPassing, 'typescript'), []);
  });

  it('flags abbreviated Go names and passes the rewrite', () => {
    assert.deepEqual(flaggedNames(examples.goFailing, 'go'), readableNamesExamples.goFlagged);
    assert.deepEqual(flaggedNames(examples.goPassing, 'go'), []);
  });

  it('flags abbreviated Rust names and passes the rewrite', () => {
    assert.deepEqual(flaggedNames(examples.rustFailing, 'rust'), readableNamesExamples.rustFlagged);
    assert.deepEqual(flaggedNames(examples.rustPassing, 'rust'), []);
  });

  it('skips strings and comments', () => {
    const code = '# tmp = 1\nmessage = "ct = 2"\n"""\nerr = 3\n"""\n';
    assert.deepEqual(flaggedNames(code, 'python'), []);
    assert.deepEqual(flaggedNames('// let tmp = 1\nconst label = `let err = ${2}`; /* var cb */', 'js'), []);
  });

  it('falls back to assignments for other languages and skips data blocks', () => {
    assert.deepEqual(flaggedNames('tmp = 4\nlocal cnt = 5\nputs tmp', 'ruby'), ['tmp', 'cnt']);
    assert.deepEqual(flaggedNames('{"tmp": 1}', 'json'), []);
  });

  it('leaves names the language requires alone', () => {
    assert.deepEqual(flaggedNames('class Store:\n    def __init__(self):\n        self.items = []', 'python'), []);
    assert.deepEqual(flaggedNames('func init() {\n}', 'go'), []);
  });

  it('does not flag a verbatim excerpt quoted from a repository', async () => {
    const [excerpt] = readableNamesExamples.repoExcerpts;
    assert.ok(excerpt);
    assert.match(excerpt.code, /ct = bytes/);
    assert.ok(flaggedNames(excerpt.code, excerpt.lang).includes('ct'));
    const flow = readableNamesExamples.repoPack.sections[0].blocks.find((block) => block.type === 'flow');
    assert.ok(flow?.type === 'flow' && flow.nodes.some((node) => node.code?.includes(excerpt.id)));
    const checkResult = await check(readableNamesExamples.repoPack);
    assert.equal(checkResult.pass, true);
    assert.deepEqual(checkResult.problems, []);
  });

  it('passes the shipped fixture modules', async () => {
    for (const pack of [iteratorProtocolModule, writingGeneratorsModule]) assert.equal((await check(pack)).pass, true);
  });
});
