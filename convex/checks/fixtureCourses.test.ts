import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { listGlossaryTerms } from '../mcp/moduleBrief';
import { pythonGeneratorsMap } from '../lib/fixtures/pythonGeneratorsMap';
import { iteratorProtocolModule, writingGeneratorsModule } from '../lib/fixtures/pythonGeneratorsModules';
import { secretStorageMap } from '../lib/fixtures/secretStorageMap';
import { passwordsToKeysModule } from '../lib/fixtures/secretStorageModules';
import { quizPlacementExamples } from './quizPlacement/examples';
import { quizTransferExamples } from './quizTransfer/examples';
import { termOrderExamples } from './termOrder/examples';
import { runCodeSamples } from '../lib/codeSampleRunner';
import { listCodeSamples, toCodeRunReports } from './codeRuns/reports';
import { listRunnableCodeBlocks } from './moduleText';
import { runChecks } from './runner';
import type { CheckID } from './types';
import type { ModulePack } from '../lib/courseSchema';
import type { ConceptMap } from '../lib/conceptMapSchema';

async function listFailingCodeChecks(
  pack: ModulePack,
  map: ConceptMap,
  earlier: ModulePack[] = []
): Promise<CheckID[]> {
  const earlierModules = earlier.map((earlierPack) => ({
    plan: map.modules.find((plan) => plan.id === earlierPack.id) ?? map.modules[0],
    pack: earlierPack
  }));
  const blocks = listRunnableCodeBlocks(pack);
  const codeRunsInBrowserRuntime = toCodeRunReports(blocks, await runCodeSamples(listCodeSamples(blocks)));
  const run = await runChecks(
    { pack, map, termsTaughtEarlier: listGlossaryTerms(earlierModules), codeRunsInBrowserRuntime },
    { stages: ['code'] }
  );
  return run.results.filter((checkResult) => !checkResult.pass).map((checkResult) => checkResult.checkId);
}

describe('the code checks over the fixture courses', () => {
  it('pass every module of the python generators course', async () => {
    assert.deepEqual(await listFailingCodeChecks(iteratorProtocolModule, pythonGeneratorsMap), []);
    assert.deepEqual(
      await listFailingCodeChecks(writingGeneratorsModule, pythonGeneratorsMap, [iteratorProtocolModule]),
      []
    );
  });

  it('pass the key-derivation module whose quick checks sit inline and use new scenarios', async () => {
    assert.deepEqual(await listFailingCodeChecks(passwordsToKeysModule, secretStorageMap), []);
  });

  it('catch each reported course problem with the check written for it', async () => {
    const cases: [ModulePack, CheckID[]][] = [
      [quizPlacementExamples.checkBeforeItsContent, ['term-order', 'quiz-placement']],
      [quizTransferExamples.repeatsLessonStory, ['quiz-transfer']],
      [termOrderExamples.bareAbbreviation, ['term-order']],
      [termOrderExamples.popoverLeansOnUntaughtAbbreviation, ['term-order']]
    ];
    for (const [pack, checkIds] of cases)
      assert.deepEqual(await listFailingCodeChecks(pack, secretStorageMap), checkIds);
  });
});
