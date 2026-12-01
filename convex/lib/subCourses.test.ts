import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { QUOTE_MAX_LENGTH } from './chatParts';
import { checkSubCourseStart } from './subCourses';

const anchor = { moduleId: 'm2', sectionId: 'ghash', quote: 'GHASH multiplies in GF(2^128).' };

describe('checkSubCourseStart', () => {
  it('accepts a topic, a goal and an anchor, trimmed', () => {
    const checked = checkSubCourseStart({
      parentChatId: 'chats:1',
      topic: '  GHASH   multiplication ',
      goal: '  understand the field  ',
      anchor: { moduleId: ' m2 ', sectionId: ' ghash ', quote: ' GHASH multiplies in GF(2^128). ' }
    });
    assert.deepEqual(checked, {
      kind: 'accepted',
      topic: 'GHASH multiplication',
      goal: 'understand the field',
      anchor
    });
  });

  it('drops an empty goal, section and quote instead of storing blanks', () => {
    const checked = checkSubCourseStart({
      parentChatId: 'chats:1',
      topic: 'HKDF in depth',
      goal: '   ',
      anchor: { moduleId: 'm1', sectionId: ' ', quote: '' }
    });
    assert.deepEqual(checked, { kind: 'accepted', topic: 'HKDF in depth', anchor: { moduleId: 'm1' } });
  });

  it('rejects a topic that is too short, like any course request', () => {
    const checked = checkSubCourseStart({ parentChatId: 'chats:1', topic: 'ab', anchor });
    assert.equal(checked.kind, 'rejected');
  });

  it('rejects a goal over the course request limit', () => {
    const checked = checkSubCourseStart({ parentChatId: 'chats:1', topic: 'HKDF', goal: 'x'.repeat(501), anchor });
    assert.equal(checked.kind, 'rejected');
  });

  it('rejects an anchor with no module', () => {
    const checked = checkSubCourseStart({ parentChatId: 'chats:1', topic: 'HKDF', anchor: { moduleId: '  ' } });
    assert.deepEqual(checked, { kind: 'rejected', problem: 'Pick the module the sub-course starts from.' });
  });

  it('rejects a quote longer than a chat quote may be', () => {
    const quote = 'x'.repeat(QUOTE_MAX_LENGTH + 1);
    const checked = checkSubCourseStart({ parentChatId: 'chats:1', topic: 'HKDF', anchor: { moduleId: 'm1', quote } });
    assert.equal(checked.kind, 'rejected');
  });
});
