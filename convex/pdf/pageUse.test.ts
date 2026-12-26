import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { listModulePageProblems, listPlanPageProblems } from './pageUse';

import type { ModulePack } from '../lib/courseSchema';
import type { PDFPageReading } from './types';

const buildPage = (pageNumber: number, figureLabels: string[] = []): PDFPageReading => ({
  pageNumber,
  printedLabel: null,
  text: '',
  figures: figureLabels.map((label) => ({ label, description: 'A drawing.' })),
  ownText: '',
  isChecked: true
});

const buildPack = (text: string): Pick<ModulePack, 'sections' | 'quiz'> => ({
  sections: [{ id: 'overview', title: 'Overview', blocks: [{ type: 'p', text }] }]
});

describe('listPlanPageProblems', () => {
  it('accepts a plan where every page is taught or left out with a reason', () => {
    const modules = [
      { id: 'first', pages: [1, 2] },
      { id: 'second', pages: [2, 3] }
    ];
    const leftOut = [{ page: 4, reason: 'References' }];
    assert.deepEqual(
      listPlanPageProblems(
        modules,
        leftOut,
        [1, 2, 3, 4].map((page) => buildPage(page))
      ),
      []
    );
  });

  it('names forgotten pages, pages that do not exist and a module with no pages', () => {
    const modules = [{ id: 'first', pages: [1, 9] }, { id: 'second' }];
    const problems = listPlanPageProblems(modules, [], [buildPage(1), buildPage(2), buildPage(3)]);
    assert.match(problems[0], /module second has no pages/);
    assert.match(problems[1], /pages 2, 3 are in no module/);
    assert.match(problems[2], /pages 9 are not in this PDF/);
  });
});

describe('listModulePageProblems', () => {
  it('accepts pages that are quoted and figures that are named, also in short form', () => {
    const pack = buildPack('Figure 1 shows the loop. Compare it with Fig. 2a.');
    const pages = [buildPage(1, ['Figure 1', 'Unlabelled figure']), buildPage(2, ['Figure 2a'])];
    assert.deepEqual(listModulePageProblems(pack, [1, 2], [], pages), []);
  });

  it('names a page with no quote and a figure that is not mentioned', () => {
    const pages = [buildPage(1, ['Figure 1']), buildPage(2)];
    const problems = listModulePageProblems(buildPack('Figure 12 is about something else.'), [1], [], pages);
    assert.equal(problems.length, 2);
    assert.match(problems[0], /Page 2 has no quote/);
    assert.match(problems[1], /Figure 1 on page 1 is not mentioned/);
  });

  it('accepts a page and a figure that are left out with a reason', () => {
    const leftOut = [
      { page: 1, figure: 'Figure 1', reason: 'Decoration' },
      { page: 2, reason: 'Repeats page 1' }
    ];
    const pages = [buildPage(1, ['Figure 1']), buildPage(2, ['Figure 2'])];
    assert.deepEqual(listModulePageProblems(buildPack('Plain text.'), [1], leftOut, pages), []);
  });
});
