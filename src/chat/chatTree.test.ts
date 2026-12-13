import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { arrangeChatTree, groupSubCourses, readListedParent } from './chatTree';

import type { Id } from '../../convex/_generated/dataModel';
import type { ChatListRow } from '../../convex/lib/types';

function makeRow(id: string, updatedAt: number, parentChatId: string | null = null): ChatListRow {
  return {
    id: id as Id<'chats'>,
    title: id,
    courseId: null,
    requestId: null,
    briefId: null,
    parentChatId: parentChatId as Id<'chats'> | null,
    updatedAt,
    course: null
  };
}

const splitCustody = makeRow('split-custody', 500);
const promptCaching = makeRow('prompt-caching', 400);
const olderSubCourse = makeRow('hkdf-in-depth', 300, 'split-custody');
const newerSubCourse = makeRow('aes-gcm-multiply', 900, 'split-custody');
const orphanSubCourse = makeRow('ghash-tables', 450, 'deleted-parent');

describe('arrangeChatTree', () => {
  it('puts each sub-course right under its parent and keeps parents in their own order', () => {
    const rows = [newerSubCourse, splitCustody, orphanSubCourse, promptCaching, olderSubCourse];
    assert.deepEqual(
      arrangeChatTree(rows).map((row) => row.id),
      ['split-custody', 'aes-gcm-multiply', 'hkdf-in-depth', 'ghash-tables', 'prompt-caching']
    );
  });

  it('sorts sub-courses newest first under the parent', () => {
    const rows = [splitCustody, olderSubCourse, newerSubCourse];
    assert.deepEqual(
      groupSubCourses(rows)
        .get('split-custody')
        ?.map((row) => row.id),
      ['aes-gcm-multiply', 'hkdf-in-depth']
    );
  });

  it('keeps a sub-course whose parent is not listed at the top level', () => {
    assert.equal(groupSubCourses([orphanSubCourse, promptCaching]).size, 0);
    assert.deepEqual(
      arrangeChatTree([orphanSubCourse, promptCaching]).map((row) => row.id),
      ['ghash-tables', 'prompt-caching']
    );
  });
});

describe('readListedParent', () => {
  const rowsByID = new Map([splitCustody, newerSubCourse].map((row) => [String(row.id), row]));

  it('finds the parent row of a sub-course', () => {
    assert.equal(readListedParent(newerSubCourse, rowsByID)?.id, 'split-custody');
  });

  it('finds nothing for a top-level chat or a deleted parent', () => {
    assert.equal(readListedParent(splitCustody, rowsByID), undefined);
    assert.equal(readListedParent(orphanSubCourse, rowsByID), undefined);
  });
});
