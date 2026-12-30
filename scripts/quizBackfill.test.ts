import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildEnvelopePack } from '../convex/checks/codeLogic/examples.ts';
import { listQuizNotes, nameQuizFile } from './quizBackfill.ts';

import type { Block, ModulePack, ModuleQuizQuestion } from '../convex/lib/courseSchema.ts';
import type { ModuleToBackfill } from './types.ts';

const QUICK_CHECK: Extract<Block, { type: 'check' }> = {
  type: 'check',
  q: 'A thief copies the database but not the key service. What can they read?',
  options: ['Nothing, the data keys are wrapped', 'Every row', 'Only the newest row'],
  answer: 0,
  explain: 'The wrapped keys need the key service.'
};

const QUIZ: ModuleQuizQuestion[] = [
  {
    id: 'yearly-change',
    sectionId: 'intro',
    q: 'A library replaces its top key every spring. Which part must be wrapped again?',
    options: ['The small data keys', 'All stored books', 'The reader cards'],
    answer: 0,
    explain: 'Only the data keys sit under the top key.'
  },
  {
    id: 'lost-row',
    sectionId: 'intro',
    q: 'One wrapped data key is deleted by mistake. How much text becomes unreadable?',
    options: ['The text of all rows', 'The text of that row', 'No text at all'],
    answer: 1,
    explain: 'Each row has a data key of its own.'
  },
  {
    id: 'why-two-layers',
    sectionId: 'intro',
    q: 'Why does a bakery chain not lock each recipe with the top key directly?',
    options: ['Recipes are too short', 'The law forbids it', 'The top key would be used far too often'],
    answer: 2,
    explain: 'A second layer keeps the top key away from daily work.'
  }
];

const buildStoredModule = (moduleNumber: number, quiz: ModuleQuizQuestion[] | undefined): ModuleToBackfill => {
  const pack: ModulePack = {
    ...buildEnvelopePack(undefined),
    id: `module-${moduleNumber}`,
    sections: [{ id: 'intro', title: 'Intro', blocks: [{ type: 'p', text: 'Keys inside keys.' }, QUICK_CHECK] }],
    quiz
  };
  return { courseId: 'course', moduleNumber, pack };
};

const listNotes = async (quiz: ModuleQuizQuestion[] | undefined): Promise<string> => {
  const stored = buildStoredModule(1, quiz);
  return (await listQuizNotes(stored, [stored])).join('\n');
};

describe('checking written quiz questions before they reach a course', () => {
  it('names one file for each module', () => {
    assert.equal(nameQuizFile('envelopes', 3), 'envelopes-module-3.json');
  });

  it('accepts three new questions', async () => {
    assert.equal(await listNotes(QUIZ), '');
  });

  it('refuses a module without questions', async () => {
    assert.match(await listNotes(undefined), /no quiz list/);
  });

  it('refuses a copy of a quick check', async () => {
    const { type: _blockType, ...copiedCheck } = QUICK_CHECK;
    const copy = { ...copiedCheck, id: 'copied-check', sectionId: 'intro' };
    assert.match(await listNotes([copy, QUIZ[1], QUIZ[2]]), /repeats quick check 1/);
  });

  it('refuses a question about a section that does not exist', async () => {
    assert.match(await listNotes([{ ...QUIZ[0], sectionId: 'missing' }, QUIZ[1], QUIZ[2]]), /missing/);
  });
});
