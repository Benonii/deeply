import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { listNewFixNotes } from './checkProblems';

import type { CheckID, CheckProblem } from '../checks/types';
import type { EditCheckReport } from './types';

const buildReport = (checkId: CheckID, problems: CheckProblem[], lintProblems: string[] = []): EditCheckReport => ({
  checkResults: [{ checkId, version: '1', mode: 'on', pass: false, problems, fixNote: '' }],
  lintProblems
});

const buildLength = (where: string, words: number) => ({
  where,
  size: words,
  message: `runs ${words} words, the limit is 600; cut at least ${words - 600} words or split it into two sections`
});

const moved = { oldSectionId: 'design', newSectionId: 'design-run' };

describe('a section that was already over the word limit', () => {
  it('may get shorter without reaching the limit, but not longer', () => {
    const baseline = buildReport('load', [buildLength('design', 900)]);
    assert.deepEqual(listNewFixNotes(buildReport('load', [buildLength('design', 700)]), baseline), []);
    assert.match(
      listNewFixNotes(buildReport('load', [buildLength('design', 901)]), baseline).join(),
      /runs 901 words.*cut at least 301/
    );
  });

  it('may be split into two parts that are each still too long', () => {
    const baseline = buildReport('load', [buildLength('design', 1300)]);
    const edited = buildReport('load', [buildLength('design', 650), buildLength('design-run', 650)]);
    assert.deepEqual(listNewFixNotes(edited, baseline, moved), []);
  });
});

describe('a split of a section with problems it already had', () => {
  it('does not report them again under the new section', () => {
    const readProblem = (sectionId: string) => ({
      where: `${sectionId}/Seal the share`,
      message: 'code block 1 line 2: k is too short'
    });
    const readLint = (sectionId: string) => `keys/${sectionId}: check "Why?" has no conceptId`;
    const baseline = buildReport('readable-names', [readProblem('design')], [readLint('design')]);
    const edited = buildReport('readable-names', [readProblem('design-run')], [readLint('design-run')]);
    assert.deepEqual(listNewFixNotes(edited, baseline, moved), []);
    assert.equal(listNewFixNotes(edited, baseline).length, 2);
  });

  it('does not mix up a new section whose id is part of the old one', () => {
    const report = buildReport('order', [{ where: 'running-out/Start', message: 'uses a term too early' }]);
    const running = { oldSectionId: 'running-out', newSectionId: 'running' };
    assert.deepEqual(listNewFixNotes(report, report, running), []);
    const renamed = buildReport('order', [{ where: 'running/Start', message: 'uses a term too early' }]);
    assert.deepEqual(listNewFixNotes(renamed, report, running), []);
  });

  it('does not report quiz grouping again because there is one more section', () => {
    const readGrouping = (sectionCount: number) => ({
      where: 'end/block 2',
      message: `all 2 quick checks sit in the last section of a module with ${sectionCount} teaching sections`
    });
    const baseline = buildReport('quiz-placement', [readGrouping(3)]);
    assert.deepEqual(listNewFixNotes(buildReport('quiz-placement', [readGrouping(4)]), baseline, moved), []);
  });
});

describe('a repeated quiz question the module already had', () => {
  it('is not reported again when an edit renumbers the quick checks', () => {
    const readRepeat = (checkNumber: number) => ({
      where: 'keys/quiz leaked-table',
      message: `repeats quick check ${checkNumber} in module "Keys" (71% of the words are the same)`
    });
    const baseline = buildReport('quiz-repeats', [readRepeat(3)]);
    assert.deepEqual(listNewFixNotes(buildReport('quiz-repeats', [readRepeat(2)]), baseline), []);
  });
});
