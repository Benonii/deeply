import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loadCheck } from '../checks/load/check';
import { loadExamples } from '../checks/load/examples';
import { pythonGeneratorsMap } from '../lib/fixtures/pythonGeneratorsMap';
import { toCheckRunRow } from './checkReport';

describe('the row a check result is stored as', () => {
  it('keeps only the problem fields the checkRuns table holds', async () => {
    const outcome = await loadCheck.run({ pack: loadExamples.failingTooLongSection, map: pythonGeneratorsMap });
    assert.ok(outcome.problems.some((problem) => problem.size !== undefined));

    const row = toCheckRunRow({ ...outcome, checkId: loadCheck.checkId, version: loadCheck.version, mode: 'on' });

    assert.deepEqual(
      row.problems,
      outcome.problems.map((problem) => ({ where: problem.where, message: problem.message }))
    );
  });
});
