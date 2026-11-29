import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { countPassedConcepts, hasCourse, isBuiltinCourseId } from './chats';
import { readChatTitle, readOwnedChat } from './chats';
import { readQuoteFromMetadata, readSavableParts, readUserText } from './chats';
import { toUIMessage } from './chats';
import { buildQuotePart, isPushedMessage } from './chatHistory';

import type { UIMessage } from 'ai';

const courseRequestPart = {
  type: 'tool-create_course_request',
  toolCallId: 'call-1',
  state: 'output-available',
  input: { topic: 'WebGPU' },
  output: { kind: 'created', requestId: 'request-1', topic: 'WebGPU', chatId: 'chat-1', isInNewChat: false }
} as UIMessage['parts'][number];

describe('readOwnedChat', () => {
  const chat = { ownerId: 'user-a', title: 'WebGPU' };

  it('returns the chat to its owner', () => {
    assert.equal(readOwnedChat(chat, 'user-a'), chat);
  });

  it('hides the chat from anyone else', () => {
    assert.equal(readOwnedChat(chat, 'user-b'), null);
  });

  it('returns nothing for a chat that does not exist', () => {
    assert.equal(readOwnedChat(null, 'user-a'), null);
  });
});

describe('hasCourse', () => {
  it('lets a fresh chat take a course request', () => {
    assert.equal(hasCourse({}), false);
  });

  it('counts a request still being built as the chat course', () => {
    assert.equal(hasCourse({ requestId: 'request-1' as never }), true);
  });

  it('counts a linked course, built in or generated', () => {
    assert.equal(hasCourse({ courseId: 'how-gpus-draw' }), true);
  });
});

describe('readChatTitle', () => {
  it('uses the first message, trimmed and on one line', () => {
    assert.equal(readChatTitle('  make me a course\n on   WebGPU  '), 'make me a course on WebGPU');
  });

  it('cuts a long message to eighty characters', () => {
    const title = readChatTitle('word '.repeat(40));
    assert.equal(title.length, 80);
    assert.ok(title.endsWith('…'));
  });

  it('falls back to New chat when the message has no text', () => {
    assert.equal(readChatTitle('   '), 'New chat');
  });
});

describe('readUserText', () => {
  it('keeps only the text parts a person typed', () => {
    const parts = [{ type: 'text', text: 'hello' }, courseRequestPart, { type: 'text', text: 'there' }];
    assert.equal(readUserText(parts), 'hello\nthere');
  });

  it('ignores parts that are not objects', () => {
    assert.equal(readUserText([null, 'text', 3]), '');
  });
});

describe('readSavableParts', () => {
  it('keeps text and finished tool calls so a reload shows the course card', () => {
    const parts: UIMessage['parts'] = [{ type: 'step-start' }, courseRequestPart, { type: 'text', text: 'Started.' }];
    assert.deepEqual(readSavableParts(parts), parts);
  });

  it('drops a tool call that never got its result', () => {
    const pending = { ...courseRequestPart, state: 'input-available', output: undefined } as UIMessage['parts'][number];
    assert.deepEqual(readSavableParts([{ type: 'step-start' }, pending, { type: 'text', text: 'Hi' }]), [
      { type: 'step-start' },
      { type: 'text', text: 'Hi' }
    ]);
  });

  it('saves nothing when the reply was empty', () => {
    assert.deepEqual(readSavableParts([{ type: 'step-start' }, { type: 'text', text: '  ' }]), []);
  });
});

describe('toUIMessage', () => {
  it('loads a saved row back as the message the chat renders', () => {
    const message = toUIMessage({ _id: 'message-1', role: 'assistant', parts: [courseRequestPart] });
    assert.deepEqual(message, { id: 'message-1', role: 'assistant', parts: [courseRequestPart] });
  });
});

describe('isBuiltinCourseId', () => {
  it('accepts the ids the hand-written courses use', () => {
    assert.equal(isBuiltinCourseId('convex'), true);
    assert.equal(isBuiltinCourseId('python-generators'), true);
  });

  it('turns away ids that could not name a course', () => {
    assert.equal(isBuiltinCourseId(''), false);
    assert.equal(isBuiltinCourseId('../account'), false);
    assert.equal(isBuiltinCourseId('a'.repeat(65)), false);
  });
});

describe('countPassedConcepts', () => {
  it('counts only the concepts whose last check passed', () => {
    const rows = [{ lastResult: 'pass' }, { lastResult: 'fail' }, { lastResult: 'pass' }] as const;
    assert.equal(countPassedConcepts([...rows]), 2);
  });
});

describe('quoted passages', () => {
  it('turns a stored quote part back into the message quote the composer sent', () => {
    const message = toUIMessage({
      _id: 'message-2',
      role: 'user',
      parts: [buildQuotePart('yield hands back a value'), { type: 'text', text: 'why?' }]
    });
    assert.deepEqual(message.parts, [{ type: 'text', text: 'why?' }]);
    assert.deepEqual(message.metadata, {
      custom: { quote: { text: 'yield hands back a value', messageId: 'message-2' } }
    });
  });

  it('reads the quote from the outgoing message metadata, flattened and capped', () => {
    const metadata = { custom: { quote: { text: `  one\n two ${'x'.repeat(2000)}`, messageId: 'pane' } } };
    const quote = readQuoteFromMetadata(metadata);
    assert.ok(quote?.startsWith('one two x'));
    assert.equal(quote?.length, 1200);
    assert.equal(readQuoteFromMetadata(undefined), null);
    assert.equal(readQuoteFromMetadata({ custom: {} }), null);
  });
});

describe('isPushedMessage', () => {
  it('picks out the messages the server posts on its own', () => {
    assert.equal(isPushedMessage([{ type: 'tool-quiz_review', output: {} }]), true);
    assert.equal(isPushedMessage([{ type: 'tool-explain_back', output: {} }]), true);
    assert.equal(isPushedMessage([courseRequestPart]), false);
    assert.equal(isPushedMessage([{ type: 'text', text: 'hi' }]), false);
  });
});
