import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pythonGeneratorsCourse } from '../lib/fixtures/pythonGenerators';
import { readModuleForTool, searchCourse } from './courseTools';

import type { CourseSource } from '../player/types';

const source: CourseSource = {
  title: pythonGeneratorsCourse.pack.title,
  tagline: pythonGeneratorsCourse.pack.tagline,
  summary: pythonGeneratorsCourse.pack.summary,
  map: pythonGeneratorsCourse.map,
  modules: pythonGeneratorsCourse.pack.modules
};

describe('readModuleForTool', () => {
  it('reads a module by its number or its id', () => {
    const byNumber = readModuleForTool(source, '2');
    const byId = readModuleForTool(source, 'writing-generators');
    assert.equal(byNumber.kind === 'module' && byNumber.title, 'Writing generators');
    assert.deepEqual(byNumber, byId);
    assert.match(byNumber.kind === 'module' ? byNumber.text : '', /## yield suspends, return ends/);
  });

  it('lists the modules when the reference matches none', () => {
    assert.deepEqual(readModuleForTool(source, '7'), {
      kind: 'missing',
      modules: ['1. The iterator protocol (iterator-protocol)', '2. Writing generators (writing-generators)']
    });
  });
});

describe('searchCourse', () => {
  it('finds the sections that teach a word, with their module numbers', () => {
    const hits = searchCourse(source, 'StopIteration');
    const sections = hits.flatMap((hit) => (hit.kind === 'section' ? [`${hit.moduleNumber}:${hit.sectionId}`] : []));
    assert.ok(sections.includes('1:running-out'));
  });

  it('ranks the section matching more of the words first', () => {
    const [best] = searchCourse(source, 'memory flat lazy');
    assert.equal(best?.kind === 'section' && best.sectionId, 'why-memory-stays-flat');
  });

  it('finds quoted research claims too', () => {
    const hits = searchCourse(source, 'StopIteration exception raised');
    assert.ok(hits.some((hit) => hit.kind === 'claim'));
  });

  it('returns nothing for words that are too short or absent', () => {
    assert.deepEqual(searchCourse(source, 'a b'), []);
    assert.deepEqual(searchCourse(source, 'kubernetes'), []);
  });
});
