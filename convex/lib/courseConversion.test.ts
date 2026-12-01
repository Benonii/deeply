import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { hasRetiredProgress, readConvertedCheckId, readConvertedCourseMeta } from './courseConversion';
import { renameRetiredProgress } from './courseConversion';
import { convexCourse } from './retiredCourses/convex/index';
import { crdtsCourse } from './retiredCourses/crdts/index';

describe('renameRetiredProgress', () => {
  it('moves the old course keys to the new course and keeps every other key', () => {
    const renamed = renameRetiredProgress(
      { 'crdts:why-sync': true, 'crdts:sequences': false, 'g-webgpu:m1': true },
      'crdts',
      'g-crdts-and-local-first-sync'
    );
    assert.deepEqual(renamed, {
      'g-crdts-and-local-first-sync:why-sync': true,
      'g-crdts-and-local-first-sync:sequences': false,
      'g-webgpu:m1': true
    });
  });

  it('reads keys saved before courses had a prefix as the written Convex course', () => {
    assert.deepEqual(renameRetiredProgress({ functions: true }, 'convex', 'g-how-convex-works'), {
      'g-how-convex-works:functions': true
    });
    assert.deepEqual(renameRetiredProgress({ functions: true }, 'crdts', 'g-crdts'), { functions: true });
  });

  it('keeps a module done when the old and the new key disagree', () => {
    const renamed = renameRetiredProgress({ 'crdts:why-sync': true, 'g-crdts:why-sync': false }, 'crdts', 'g-crdts');
    assert.deepEqual(renamed, { 'g-crdts:why-sync': true });
  });

  it('does not read a longer course id as the retired one', () => {
    assert.equal(hasRetiredProgress({ 'crdts-advanced:m1': true }, 'crdts'), false);
    assert.equal(hasRetiredProgress({ 'crdts:m1': true }, 'crdts'), true);
  });
});

describe('readConvertedCheckId', () => {
  it('maps a hashed quick check id of the written Convex course to the section it checks', () => {
    assert.equal(readConvertedCheckId(convexCourse, 'check:mental-model/1ie4k4c'), 'check:mental-model/feature-map/2');
  });

  it('maps a CRDT check id from the old closing section back to the section it checks', () => {
    assert.equal(readConvertedCheckId(crdtsCourse, 'check:why-sync/check-yourself/0'), 'check:why-sync/models/3');
  });

  it('keeps ids that did not change', () => {
    assert.equal(readConvertedCheckId(crdtsCourse, 'check:why-sync/models/3'), 'check:why-sync/models/3');
  });

  it('has one mapping for every quick check of the written Convex course', () => {
    const checkCount = convexCourse.pack.modules
      .flatMap((pack) => pack.sections)
      .flatMap((section) => section.blocks)
      .filter((block) => block.type === 'check').length;
    assert.equal(Object.keys(convexCourse.checkIdRenames).length, checkCount);
    assert.equal(new Set(Object.values(convexCourse.checkIdRenames)).size, checkCount);
  });
});

describe('readConvertedCourseMeta', () => {
  it('keys the stored meta by the new slug and leaves the modules out', () => {
    const meta = readConvertedCourseMeta(crdtsCourse, 'crdts-and-local-first-sync');
    assert.equal(meta.id, 'crdts-and-local-first-sync');
    assert.equal(meta.title, 'CRDTs, Deeply');
    assert.equal('modules' in meta, false);
  });
});
