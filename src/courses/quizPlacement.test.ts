import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { quizPlacementCheck } from '../../convex/checks/quizPlacement/check';
import { pythonGeneratorsCourse } from '../../convex/lib/fixtures/pythonGenerators';
import { demoCourse } from '../engine/__fixtures__/demoPack';
import { crdtsPack } from './crdts/pack';
import type { ConceptMap } from '../../convex/lib/conceptMapSchema';
import type { CoursePack } from '../../convex/lib/courseSchema';

const mapWithoutPlan: ConceptMap = {
  schemaVersion: 2,
  goal: { text: '', conceptIds: [] },
  concepts: [],
  edges: [],
  modules: [],
  sources: []
};

const builtinPacks: { pack: CoursePack; map: ConceptMap }[] = [
  { pack: crdtsPack, map: mapWithoutPlan },
  pythonGeneratorsCourse,
  ...(demoCourse.format === 'pack' ? [{ pack: demoCourse.pack, map: mapWithoutPlan }] : [])
];

describe('the built-in course packs', () => {
  it('pass the quiz placement check in every module', async () => {
    const failures: string[] = [];
    for (const { pack: coursePack, map } of builtinPacks)
      for (const pack of coursePack.modules) {
        const outcome = await quizPlacementCheck.run({ pack, map });
        for (const problem of outcome.problems) failures.push(`${coursePack.id}/${problem.where}: ${problem.message}`);
      }
    assert.deepEqual(failures, []);
  });

  it('gather every check of a crdts module in one closing check yourself section', () => {
    for (const pack of crdtsPack.modules) {
      const closing = pack.sections.at(-1);
      assert.equal(closing?.title, 'Check yourself', pack.id);
      assert.ok(
        pack.sections.slice(0, -1).every((section) => section.blocks.every((block) => block.type !== 'check')),
        pack.id
      );
      assert.ok(
        closing?.blocks.every((block) => block.type === 'check'),
        pack.id
      );
    }
  });
});
