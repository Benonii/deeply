import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildTermIndex } from './lessonIndex';

import type { ModulePack } from '../../convex/lib/courseSchema';

const subCourseModule = {
  id: 'generator-return',
  n: 1,
  title: 'When a generator returns',
  pack: {
    glossary: [
      {
        id: 'stopiteration',
        term: 'StopIteration',
        definition: 'The signal a drained iterator raises.',
        taughtInParent: 'iterator-protocol'
      },
      { id: 'return-value', term: 'return value', definition: 'What a generator hands back as it ends.' }
    ]
  } as ModulePack
};

const parentCourse = {
  base: '/g/python-generators',
  modules: [
    { id: 'iterator-protocol', moduleNumber: 1, title: 'The iterator protocol' },
    { id: 'writing-generators', moduleNumber: 2, title: 'Writing generators' }
  ]
};

describe('buildTermIndex in a sub-course', () => {
  it('links a term the parent taught back to the parent module', () => {
    const terms = buildTermIndex([subCourseModule], parentCourse);
    assert.deepEqual(terms.get('stopiteration')?.parentLink, {
      href: '/g/python-generators/m/iterator-protocol',
      moduleNumber: 1,
      moduleTitle: 'The iterator protocol'
    });
    assert.equal(terms.get('return-value')?.parentLink, null);
  });

  it('still marks the term as taught in the parent while the parent course is not loaded', () => {
    const terms = buildTermIndex([subCourseModule]);
    assert.deepEqual(terms.get('stopiteration')?.parentLink, { href: null, moduleNumber: null, moduleTitle: '' });
  });
});
