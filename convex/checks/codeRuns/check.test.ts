import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pythonGeneratorsMap } from '../../lib/fixtures/pythonGeneratorsMap';
import { codeRunsCheck } from './check';
import { codeRunsExamples } from './examples';
import type { CodeRunReport } from '../submissionSchema';

const check = (codeRunsInBrowserRuntime?: CodeRunReport[]) =>
  codeRunsCheck.run({
    pack: codeRunsExamples.pack,
    map: pythonGeneratorsMap,
    submission: { codeRuns: codeRunsExamples.passing },
    codeRunsInBrowserRuntime
  });

describe('check 1, code runs', () => {
  it('passes when every runnable block printed in the browser runtime what the lesson says it prints', async () => {
    const checkResult = await check(codeRunsExamples.passing);
    assert.equal(checkResult.pass, true);
    assert.deepEqual(checkResult.problems, []);
    assert.equal(checkResult.fixNote, '');
    assert.equal(checkResult.shouldBlockPublishing, undefined);
  });

  it('fails the block whose output differs, and names both outputs', async () => {
    const checkResult = await check(codeRunsExamples.failingOutput);
    assert.equal(checkResult.pass, false);
    assert.equal(checkResult.problems.length, 1);
    assert.equal(checkResult.fixNote, 'code block 2 prints "3\\n2\\ntrue\\n", lesson says "3\\n2\\nfalse\\n"');
    assert.equal(checkResult.shouldBlockPublishing, undefined);
  });

  it('ignores trailing whitespace and line endings', async () => {
    const checkResult = await check([
      { block: 1, stdout: 'generator  \r\n3\r\n[2, 1]' },
      { block: 2, stdout: '3\n2\nfalse\n\n\n' }
    ]);
    assert.equal(checkResult.pass, true);
  });

  it('fails a block that raised in the browser and blocks publishing', async () => {
    const checkResult = await check(codeRunsExamples.failingError);
    assert.equal(checkResult.pass, false);
    assert.equal(checkResult.shouldBlockPublishing, true);
    assert.match(
      checkResult.fixNote,
      /code block 2 raises "SyntaxError: Unexpected identifier" in the reader's javascript runtime/
    );
  });

  it('trusts the browser runtime over what the agent says it saw', async () => {
    const checkResult = await check(codeRunsExamples.failingOutput);
    assert.equal(checkResult.pass, false);
  });

  it('fails a block the runtime did not run and blocks publishing', async () => {
    const checkResult = await check(codeRunsExamples.failingMissing);
    assert.equal(checkResult.pass, false);
    assert.equal(checkResult.shouldBlockPublishing, true);
    assert.match(checkResult.problems[0].message, /code block 2 was not run/);
  });

  it('fails and blocks publishing when the runtime ran nothing at all', async () => {
    const checkResult = await check(undefined);
    assert.equal(checkResult.pass, false);
    assert.equal(checkResult.shouldBlockPublishing, true);
    assert.match(checkResult.fixNote, /the 2 runnable code blocks could not be run/);
  });
});
