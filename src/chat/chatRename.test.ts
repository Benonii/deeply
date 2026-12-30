import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CHAT_TITLE_MAX_LENGTH, NEW_CHAT_TITLE } from '../../convex/lib/chats';
import { EMPTY_NAME_PROBLEM, readChatRename, RESERVED_NAME_PROBLEM } from './chatRename';

describe('readChatRename', () => {
  it('turns away an empty name and a name made only of spaces', () => {
    assert.deepEqual(readChatRename('', 'WebGPU'), { kind: 'rejected', problem: EMPTY_NAME_PROBLEM });
    assert.deepEqual(readChatRename('  \t ', 'WebGPU'), { kind: 'rejected', problem: EMPTY_NAME_PROBLEM });
  });

  it('turns away an empty name in a chat that has no name yet', () => {
    assert.deepEqual(readChatRename('', NEW_CHAT_TITLE), { kind: 'rejected', problem: EMPTY_NAME_PROBLEM });
  });

  it('turns away the name that the next message would replace', () => {
    assert.deepEqual(readChatRename(' New  chat ', 'WebGPU'), { kind: 'rejected', problem: RESERVED_NAME_PROBLEM });
  });

  it('has nothing to save when only the spacing differs', () => {
    assert.deepEqual(readChatRename(' WebGPU  basics ', 'WebGPU basics'), { kind: 'unchanged' });
  });

  it('keeps a name of the longest allowed length whole', () => {
    const longestName = 'a'.repeat(CHAT_TITLE_MAX_LENGTH);
    assert.deepEqual(readChatRename(longestName, 'WebGPU'), { kind: 'changed', title: longestName });
  });
});
