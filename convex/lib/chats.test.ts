import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { countPassedConcepts, hasCourse } from './chats';
import { readChatTitle, readOwnedChat } from './chats';
import { readSavableParts, readTurnInput, readUserText } from './chats';
import { toUIMessage } from './chats';
import { buildQuotePart } from './chatHistory';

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

  it('keeps web sources and drops the web search call, which only the provider can replay', () => {
    const source = { type: 'source-url', sourceId: 'source-1', url: 'https://docs.example.com/a', title: 'A' } as const;
    const webSearch = {
      type: 'tool-web_search',
      toolCallId: 'search-1',
      state: 'output-available',
      input: {},
      output: {},
      providerExecuted: true
    } as UIMessage['parts'][number];
    const text = { type: 'text', text: 'From the web.' } as const;
    assert.deepEqual(readSavableParts([{ type: 'step-start' }, webSearch, source, text]), [
      { type: 'step-start' },
      source,
      text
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

  it('keeps the id the sending device gave the message, so every device shows it once', () => {
    const row = { _id: 'message-3', role: 'user' as const, parts: [{ type: 'text', text: 'hi' }] };
    const message = toUIMessage({ ...row, clientMessageId: 'sent-on-phone' });
    assert.equal(message.id, 'sent-on-phone');
  });

  it('marks a reply that was saved after its stream was cut, so a device can tell it from a finished one', () => {
    const row = { _id: 'message-4', role: 'assistant' as const, parts: [{ type: 'text', text: 'First, the cl' }] };
    assert.deepEqual(toUIMessage({ ...row, isCutOff: true }).metadata, { isCutOff: true });
    assert.equal(toUIMessage(row).metadata, undefined);
  });
});

describe('countPassedConcepts', () => {
  it('counts only the concepts whose last check passed', () => {
    const rows = [{ lastResult: 'pass' }, { lastResult: 'fail' }, { lastResult: 'pass' }] as const;
    assert.equal(countPassedConcepts([...rows]), 2);
  });
});

describe('quoted passages', () => {
  const replyQuote = {
    text: 'GHASH uses GF(2^128).',
    note: 'why this field?',
    origin: 'reply' as const,
    messageId: 'm1'
  };

  it('loads a stored quote part back as a part the message renders', () => {
    const quotePart = buildQuotePart(replyQuote);
    const message = toUIMessage({ _id: 'message-2', role: 'user', parts: [quotePart, { type: 'text', text: 'and?' }] });
    assert.deepEqual(message.parts, [quotePart, { type: 'text', text: 'and?' }]);
  });

  it('accepts a message made only of quoted passages', () => {
    const input = readTurnInput([
      { type: 'data-quote', data: replyQuote },
      { type: 'data-quote', data: { ...replyQuote, text: 'Counter mode XORs.', note: '' } }
    ]);
    assert.equal(input.kind, 'accepted');
    assert.equal(input.kind === 'accepted' ? input.quotes.length : 0, 2);
  });

  it('accepts a long pasted message whole', () => {
    const pastedCode = 'const encoded = new Uint8Array(4);\n'.repeat(3000).trim();
    const input = readTurnInput([{ type: 'text', text: pastedCode }]);
    assert.equal(input.kind === 'accepted' ? input.text : input.message, pastedCode);
  });

  it('turns away a quote it cannot read and more quotes than the limit', () => {
    const unreadable = readTurnInput([
      { type: 'data-quote', data: { text: '' } },
      { type: 'text', text: 'hi' }
    ]);
    assert.equal(unreadable.kind, 'rejected');
    const tooMany = readTurnInput(Array.from({ length: 7 }, () => ({ type: 'data-quote', data: replyQuote })));
    assert.equal(tooMany.kind, 'rejected');
  });
});
