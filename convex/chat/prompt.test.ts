import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SYSTEM } from '../generate/prompts';
import { pythonGeneratorsCourse } from '../lib/fixtures/pythonGenerators';
import { pythonGeneratorsMap } from '../lib/fixtures/pythonGeneratorsMap';
import { readInlineTokens } from '../lib/inlineTokens';
import { JARGON_RULE, PLAIN_PROSE_RULE } from '../lib/writingRules';
import { buildModuleBrief } from '../mcp/moduleBrief';
import { renderCourseBrief, renderRequestBrief, SITUATION_NOTE_TAG } from './contextLayers';
import { CHAT_SYSTEM_PROMPT } from './prompt';
import { buildChatTools } from './tools';

import type { CourseSource } from '../player/types';
import type { ChatToolContext } from './types';

const source: CourseSource = {
  title: pythonGeneratorsCourse.pack.title,
  tagline: pythonGeneratorsCourse.pack.tagline,
  summary: pythonGeneratorsCourse.pack.summary,
  map: pythonGeneratorsCourse.map,
  modules: pythonGeneratorsCourse.pack.modules
};

const tools = buildChatTools({
  actionContext: {} as ChatToolContext['actionContext'],
  userId: 'learner-1',
  chatId: 'chat-1',
  course: source,
  editScope: null,
  pane: null,
  learnerCourseId: 'python-generators'
});

function findRule(...patterns: RegExp[]): string | undefined {
  return CHAT_SYSTEM_PROMPT.split('\n').find((line) => patterns.every((pattern) => pattern.test(line)));
}

function readDescription(name: 'search_my_courses' | 'start_sub_course'): string {
  const { description } = tools[name];
  assert.ok(typeof description === 'string');
  return description;
}

function readTagName(text: string): string {
  return text.slice(1, text.indexOf('>'));
}

describe('the chat system prompt', () => {
  it('carries the same prose and jargon rules as module writing', () => {
    const brief = buildModuleBrief({
      map: pythonGeneratorsMap,
      plan: pythonGeneratorsMap.modules[0],
      earlierModules: []
    });
    for (const rule of [PLAIN_PROSE_RULE, JARGON_RULE]) {
      assert.ok(CHAT_SYSTEM_PROMPT.includes(rule));
      assert.ok(brief.includes(rule));
    }
    assert.ok(SYSTEM.includes(PLAIN_PROSE_RULE));
  });

  it('teaches both marks in a form the interface renders', () => {
    const marks = readInlineTokens(CHAT_SYSTEM_PROMPT);
    assert.ok(marks.some((mark) => mark.kind === 'term' && mark.termId === 'term-id' && mark.text !== 'term-id'));
    assert.ok(marks.some((mark) => mark.kind === 'definition'));
  });

  it('names only tools the chat offers', () => {
    const named = CHAT_SYSTEM_PROMPT.match(/\b[a-z]+(?:_[a-z]+)+\b/g) ?? [];
    assert.ok(named.length > 0);
    assert.deepEqual(
      named.filter((name) => !(name in tools)),
      []
    );
  });

  it('refers to the context by its real tag names, without writing the tag itself', () => {
    const request = renderRequestBrief({ topic: 'SQL', goal: '', stage: 'queued' });
    for (const tag of [readTagName(renderCourseBrief(source, 4000).text), readTagName(request)]) {
      assert.ok(CHAT_SYSTEM_PROMPT.includes(tag), tag);
      assert.equal(CHAT_SYSTEM_PROMPT.includes(`<${tag}>`), false, tag);
    }
    assert.ok(CHAT_SYSTEM_PROMPT.includes(`<${SITUATION_NOTE_TAG}>`));
  });

  it('keeps the protections a learner relies on', () => {
    assert.ok(findRule(/never/i, /invent/i, /fact/i, /source/i));
    assert.ok(findRule(/never/i, /invent/i, /course/i, /status/i));
    assert.ok(findRule(/outside this course/i, /memory/i, /search_my_courses.*web_search/i));
    assert.ok(findRule(/never/i, /rubric/i));
    assert.ok(findRule(/progress/i, /quizzes/i, /explain-backs/i));
  });

  it('routes a chat with no course to a short answer, a brief or a course', () => {
    const routing = CHAT_SYSTEM_PROMPT.slice(CHAT_SYSTEM_PROMPT.indexOf('When this chat has no course'));
    for (const name of ['search_my_courses', 'web_search', 'make_brief', 'create_course_request'])
      assert.ok(routing.includes(name), name);
  });
});

describe('the chat tool descriptions', () => {
  it('shows a course link in a form the interface renders', () => {
    const links = readInlineTokens(readDescription('search_my_courses')).filter((mark) => mark.kind === 'link');
    assert.ok(links.some((link) => link.href.startsWith('/chat/')));
  });

  it('sends the agent to their other courses, then to the confirm card, before a sub-course exists', () => {
    const description = readDescription('start_sub_course');
    assert.match(description, /search_my_courses/);
    assert.match(description, /confirm/);
  });
});
