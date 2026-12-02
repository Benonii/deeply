import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { secretStorageMap } from '../../lib/fixtures/secretStorageMap';
import { termOrderCheck } from './check';
import { hmacTaughtEarlier, termOrderExamples } from './examples';
import type { GlossaryTerm, ModulePack } from '../../lib/courseSchema';

const check = (pack: ModulePack, termsTaughtEarlier: GlossaryTerm[] = []) =>
  termOrderCheck.run({ pack, map: secretStorageMap, termsTaughtEarlier });

describe('check term-order', () => {
  it('passes a module that marks every term at its first use and explains popover words in place', async () => {
    const checkResult = await check(termOrderExamples.passing);
    assert.equal(checkResult.pass, true);
    assert.deepEqual(checkResult.problems, []);
  });

  it('fails an abbreviation used with no definition anywhere', async () => {
    const checkResult = await check(termOrderExamples.bareAbbreviation);
    assert.equal(checkResult.pass, false);
    assert.deepEqual(checkResult.problems, [
      { where: 'slow-on-purpose/block 1', message: '"HMAC" is used but never taught or defined' }
    ]);
    assert.match(checkResult.fixNote, /add a glossary entry and mark it at its first use/);
  });

  it('passes an abbreviation the sentence explains where it first appears', async () => {
    assert.equal((await check(termOrderExamples.abbreviationExplainedInPlace)).pass, true);
  });

  it('passes an abbreviation an earlier module taught', async () => {
    assert.equal((await check(termOrderExamples.bareAbbreviation, [hmacTaughtEarlier])).pass, true);
  });

  it('fails a glossary term used plainly before the mark that teaches it', async () => {
    const checkResult = await check(termOrderExamples.termUsedBeforeItsMark);
    assert.equal(checkResult.pass, false);
    assert.match(
      checkResult.problems[0].message,
      /"salt" is used at slow-on-purpose\/block 1 before it is taught at slow-on-purpose\/block 1/
    );
  });

  it('fails a popover whose definition uses an abbreviation the reader has not met', async () => {
    const checkResult = await check(termOrderExamples.popoverLeansOnUntaughtAbbreviation);
    assert.equal(checkResult.pass, false);
    assert.deepEqual(checkResult.problems, [
      {
        where: 'passwords-to-keys/glossary hkdf',
        message: 'the popover for "HKDF" uses "HMAC", which the reader has not been taught when they open it'
      }
    ]);
    assert.match(checkResult.fixNote, /explain that word in a few plain words inside the same definition/);
  });

  it('fails a popover whose definition uses a term this module only teaches later', async () => {
    const checkResult = await check(termOrderExamples.popoverLeansOnLaterTerm);
    assert.match(checkResult.problems[0].message, /the popover for "PBKDF2" uses "salt"/);
  });

  it('lets a popover use a term the reader met just before it', async () => {
    const hkdf = termOrderExamples.passing.glossary?.find((term) => term.id === 'hkdf');
    assert.match(hkdf?.definition ?? '', /key derivation function/);
    assert.equal((await check(termOrderExamples.passing)).pass, true);
  });

  it('reads a term like GF(2) as one word, not as a bare number', async () => {
    const galoisField: GlossaryTerm = { id: 'gf2', term: 'GF(2)', definition: 'The field with only 0 and 1.' };
    const base = termOrderExamples.numberInText;
    const pack = { ...base, glossary: [...(base.glossary ?? []), galoisField] };
    assert.equal((await check(pack)).pass, true);
  });

  it('does not take an all-caps role name for an abbreviation', async () => {
    assert.equal((await check(termOrderExamples.allCapsRoleName)).pass, true);
  });

  it('lets a key term definition name a term the module teaches later', async () => {
    assert.equal((await check(termOrderExamples.keyTermNamesLaterTerm)).pass, true);
  });
});
