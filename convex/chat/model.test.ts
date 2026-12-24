import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pythonGeneratorsCourse } from '../lib/fixtures/pythonGenerators';
import { buildChatContext } from './context';
import { SITUATION_NOTE_TAG } from './contextLayers';
import { buildChatPrompt, REPLY_EFFORT, selectChatModel } from './model';

import type { ModelMessage } from 'ai';
import type { StoredChatRow } from '../lib/types';
import type { CourseSource } from '../player/types';
import type { ChatContextInput, ChatPrompt } from './types';

const source: CourseSource = {
  title: pythonGeneratorsCourse.pack.title,
  tagline: pythonGeneratorsCourse.pack.tagline,
  summary: pythonGeneratorsCourse.pack.summary,
  map: pythonGeneratorsCourse.map,
  modules: pythonGeneratorsCourse.pack.modules
};

const secondTurnTexts = [
  'what is an iterator?',
  'It hands out values.',
  'and a generator?',
  'A function that yields.',
  'why is memory flat?'
];

function buildRows(texts: string[]): StoredChatRow[] {
  return texts.map((text, index) => ({
    id: `message-${index + 1}`,
    role: index % 2 === 0 ? 'user' : 'assistant',
    parts: [{ type: 'text', text }],
    createdAt: (index + 1) * 1000
  }));
}

const firstTurnRows = buildRows(secondTurnTexts.slice(0, 3));

const secondTurnRows = buildRows(secondTurnTexts);

function input(overrides: Partial<ChatContextInput>): ChatContextInput {
  return {
    course: source,
    request: null,
    pane: { moduleId: 'iterator-protocol', sectionId: '' },
    mastery: [],
    attempts: [],
    explainBacks: [],
    memory: null,
    images: [],
    history: firstTurnRows,
    ...overrides
  };
}

function buildPrompt(overrides: Partial<ChatContextInput>): ChatPrompt {
  return buildChatPrompt(buildChatContext(input(overrides)));
}

function readText(message: ModelMessage | undefined): string {
  return typeof message?.content === 'string' ? message.content : '';
}

function isSituationNote(message: ModelMessage): boolean {
  return readText(message).startsWith(`<${SITUATION_NOTE_TAG}>`);
}

function stripProviderOptions(message: ModelMessage) {
  return { role: message.role, content: message.content };
}

function hasCacheBreakpoint(message: ModelMessage | undefined): boolean {
  return message?.providerOptions?.anthropic?.cacheControl !== undefined;
}

describe('the chat prompt order', () => {
  it('sends rules and brief, then the history, then the situation note, then the newest message', () => {
    const prompt = buildPrompt({});
    assert.equal(prompt.instructions.length, 1);
    assert.ok(prompt.instructions[0]?.content.includes('<course-brief>'));
    assert.doesNotMatch(prompt.instructions[0]?.content ?? '', /<pane>|<learner-state>|<open-module/);
    assert.deepEqual(
      prompt.messages.map((message) => (isSituationNote(message) ? 'situation' : readText(message))),
      ['what is an iterator?', 'It hands out values.', 'situation', 'and a generator?']
    );
    assert.match(readText(prompt.messages[2]), /<open-module n="1" id="iterator-protocol"/);
  });

  it('puts cache breakpoints on the stable system message and the last history message only', () => {
    const prompt = buildPrompt({});
    assert.ok(hasCacheBreakpoint(prompt.instructions[0]));
    assert.deepEqual(prompt.messages.map(hasCacheBreakpoint), [false, true, false, false]);
  });

  it('keeps the prefix identical from one turn to the next while the situation changes', () => {
    const first = buildPrompt({});
    const second = buildPrompt({
      history: secondTurnRows,
      pane: { moduleId: 'writing-generators', sectionId: 'why-memory-stays-flat' },
      mastery: [{ conceptId: 'iterator', lastResult: 'pass', attempts: 1, correct: 1 }]
    });
    const firstNoteIndex = first.messages.findIndex(isSituationNote);
    const secondNoteIndex = second.messages.findIndex(isSituationNote);
    assert.deepEqual(second.instructions, first.instructions);
    assert.deepEqual(
      second.messages.slice(0, firstNoteIndex).map(stripProviderOptions),
      first.messages.slice(0, firstNoteIndex).map(stripProviderOptions)
    );
    assert.deepEqual(second.messages.slice(0, secondNoteIndex).map(readText), secondTurnTexts.slice(0, -1));
    assert.notEqual(readText(second.messages[secondNoteIndex]), readText(first.messages[firstNoteIndex]));
    assert.equal(second.messages.filter(isSituationNote).length, 1);
    assert.equal(secondNoteIndex, second.messages.length - 2);
  });

  it('places the note before an appended prompt, as the quiz review does', () => {
    const context = buildChatContext(input({ history: firstTurnRows.slice(0, 2) }));
    const prompt = buildChatPrompt(context, [...context.messages, { role: 'user', content: 'review prompt' }]);
    assert.deepEqual(
      prompt.messages.map((message) => (isSituationNote(message) ? 'situation' : readText(message))),
      ['what is an iterator?', 'It hands out values.', 'situation', 'review prompt']
    );
  });
});

describe('the chat model options', () => {
  it('keys the OpenAI prompt cache by chat id', () => {
    assert.equal(selectChatModel(REPLY_EFFORT, 'chat-1').providerOptions?.openai.promptCacheKey, 'chat-1');
  });

  it('asks either provider for the effort the caller chose', () => {
    for (const effort of ['low', 'medium'] as const) {
      const { providerOptions } = selectChatModel(effort);
      assert.equal(providerOptions?.openai.reasoningEffort, effort);
      assert.equal(providerOptions?.anthropic.effort, effort);
    }
  });
});
