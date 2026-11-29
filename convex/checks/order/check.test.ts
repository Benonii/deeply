import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pythonGeneratorsMap } from '../../lib/fixtures/pythonGeneratorsMap';
import { orderCheck } from './check';
import { orderExamples } from './examples';
import type { ModulePack } from '../../lib/courseSchema';

const check = (pack: ModulePack) => orderCheck.run({ pack, map: pythonGeneratorsMap });

describe('check 4, order', () => {
  it('passes a module that only names concepts taught by then', async () => {
    const checkResult = await check(orderExamples.passing);
    assert.equal(checkResult.pass, true);
    assert.deepEqual(checkResult.problems, []);
  });

  it('fails a module that names a concept a later module teaches', async () => {
    const checkResult = await check(orderExamples.failingEarlyConcept);
    assert.equal(checkResult.pass, false);
    assert.match(
      checkResult.problems[0].message,
      /uses "lazy evaluation", which module writing-generators teaches later/
    );
    assert.match(checkResult.fixNote, /cut the mention, or move lazy-evaluation into an earlier module/);
  });

  it('fails a glossary term that points at a later module', async () => {
    const checkResult = await check(orderExamples.failingForwardTerm);
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.problems[0].message, /glossary term yield points at module writing-generators/);
  });

  it('fails a module the concept map never planned', async () => {
    const checkResult = await check({ ...orderExamples.passing, id: 'not-in-the-map' });
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.fixNote, /not in the concept map/);
  });
});
