import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { lintBriefMap, lintBriefPack } from './briefRules';

import type { ConceptMap } from './conceptMapSchema';
import type { ModulePack } from './courseSchema';

function buildPlan(order: number): ConceptMap['modules'][number] {
  return {
    id: `part-${order}`,
    order,
    conceptIds: ['gear-ratio'],
    objective: { verb: 'trace', object: 'a gear train', context: 'when picking a ratio' }
  };
}

function buildMap(moduleCount: number): ConceptMap {
  return {
    schemaVersion: 2,
    goal: { text: 'pick a gear ratio', conceptIds: ['gear-ratio'] },
    concepts: [
      {
        id: 'gear-ratio',
        name: 'gear ratio',
        definition: 'teeth out over teeth in',
        role: 'core',
        sourceIds: []
      }
    ],
    edges: [],
    modules: Array.from({ length: moduleCount }, (_unused, index) => buildPlan(index + 1)),
    sources: []
  };
}

function buildPack(overrides: Partial<ModulePack> = {}): ModulePack {
  return {
    id: 'gear-ratios',
    n: 1,
    title: 'Gear ratios',
    kicker: 'How gears trade speed for force',
    minutes: 6,
    summary: 'Why a small gear turning a big one gives more force.',
    sections: [
      {
        id: 'answer',
        title: 'The answer',
        blocks: [
          {
            type: 'p',
            text: 'A small gear turning a big one trades speed for force.'
          },
          {
            type: 'callout',
            kind: 'insight',
            text: 'Teeth out over teeth in.'
          }
        ]
      },
      {
        id: 'how',
        title: 'How it works',
        blocks: [
          { type: 'p', text: 'Each tooth pushes one tooth.' },
          { type: 'callout', kind: 'warn', text: 'Count teeth, not sizes.' },
          {
            type: 'check',
            q: 'Which turns faster?',
            options: ['Small', 'Big', 'Same'],
            answer: 0,
            explain: 'Fewer teeth.'
          }
        ]
      }
    ],
    ...overrides
  } as ModulePack;
}

describe('lintBriefMap', () => {
  it('accepts one module', () => assert.deepEqual(lintBriefMap(buildMap(1)), []));
  it('rejects two modules', () => assert.equal(lintBriefMap(buildMap(2)).length, 1));
});

describe('lintBriefPack', () => {
  it('accepts a pack that follows the formula', () => assert.deepEqual(lintBriefPack(buildPack()), []));

  it('rejects a long pack with no answer up front and two checks', () => {
    const pack = buildPack();
    const howSection = pack.sections[1];
    const problems = lintBriefPack({
      ...pack,
      minutes: 20,
      sections: [howSection, howSection, howSection, howSection, howSection]
    });
    assert.deepEqual(problems, [
      'a brief has 2 to 4 sections, this one has 5',
      'a brief takes 3 to 8 minutes, this one says 20',
      'the first section opens with the answer as a paragraph, followed by an insight callout',
      'a brief has exactly one check block, this one has 5',
      'a brief has exactly one warn callout, this one has 5'
    ]);
  });
});
