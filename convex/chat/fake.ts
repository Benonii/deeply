import { MockLanguageModelV4, simulateReadableStream } from 'ai/test';

import { buildFakeCourseAnswer, buildFakeReviewText, buildFakeSummaryText } from './fakeReplies';
import { buildFakeToolFollowUp, hasCourseContext, readContextText } from './fakeReplies';
import { FAKE_CHART, FAKE_DIAGRAM, FAKE_DIAGRAM_FOLLOW_UP } from './fakeReplies';
import { buildFakeCaption, describeFakeImages } from './fakeReplies';
import { CAPTION_REQUEST } from './prompt';
import { FAKE_WEB_ANSWER, FAKE_WEB_RESULTS, buildFakeCourseHitAnswer, readFakeCourseHit } from './fakeReplies';
import { FAKE_BRIEF, FAKE_BRIEF_FOLLOW_UP, readTopicBriefTitle } from './fakeReplies';
import { FAKE_COURSE_OFFER_FOLLOW_UP, FAKE_NEW_SUBJECT_ANSWER } from './fakeReplies';

import type { LanguageModelV4FilePart, LanguageModelV4Prompt } from '@ai-sdk/provider';
import type { LanguageModelV4StreamPart, LanguageModelV4Usage } from '@ai-sdk/provider';
import type { CourseCardFilter } from '../lib/types';

export const isChatFake = () => process.env.CHAT_FAKE === '1';

const FAKE_MODEL_ID = 'deeply-chat-fake';

const CHUNK_MILLISECONDS = 24;

const NO_USAGE: LanguageModelV4Usage = {
  inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 0, reasoning: 0, text: 0 }
};

const FINISH_AFTER_TEXT: LanguageModelV4StreamPart = {
  type: 'finish',
  usage: NO_USAGE,
  finishReason: { unified: 'stop', raw: 'stop' }
};

const FINISH_AFTER_TOOL_CALL: LanguageModelV4StreamPart = {
  type: 'finish',
  usage: NO_USAGE,
  finishReason: { unified: 'tool-calls', raw: 'tool_calls' }
};

const COURSE_PATTERN = /\b(?:make|build|create|write|start)\b[^.?!]*?\bcourse\b\s*(?:on|about|for|covering)\s+(.+)/i;

const FILTER_PATTERNS: [CourseCardFilter, RegExp][] = [
  ['building', /\b(building|in progress|being (?:built|written)|still)\b/i],
  ['ready', /\b(ready|finished|done|can open)\b/i],
  ['all', /\b(courses|catalog|library|builds)\b/i]
];

const FALLBACK_TEXT =
  'I can start a course on any topic, or show you the ones you already have. Try "make me a course on WebGPU".';

const MODULE_READ_PATTERN = /\bread module\s+([a-z0-9-]+)/i;

const COURSE_SEARCH_PATTERN = /\bsearch (?:the course )?for\s+(.+)/i;

const FOLLOW_UP_TOOLS = new Set(['read_module', 'search_course']);

const BRIEF_PATTERN = /\bbrief\b/i;

const BRIEF_TO_COURSE_PATTERN = /\binto a course\b/i;

const QUESTION_PATTERN = /\?\s*$/;

const LEARN_PATTERN = /\b(?:i want to learn|teach me)\s+(.+?)[.?!]*$/i;

const NEW_SUBJECT_PATTERN = /\bon another subject\b/i;

const CHART_PATTERN = /\b(chart|graph|plot)/i;

const DIAGRAM_PATTERN = /\b(diagram|illustration|illustrate|draw|picture|visual)/i;

function readLastUserText(prompt: LanguageModelV4Prompt): string {
  for (let index = prompt.length - 1; index >= 0; index -= 1) {
    const message = prompt[index];
    if (message?.role !== 'user') continue;
    return message.content
      .filter((part) => part.type === 'text')
      .map((part) => part.text)
      .join('\n');
  }
  return '';
}

function listLastUserImages(prompt: LanguageModelV4Prompt): LanguageModelV4FilePart[] {
  const message = [...prompt].reverse().find((candidate) => candidate.role === 'user');
  if (message?.role !== 'user') return [];
  return message.content.filter(
    (part): part is LanguageModelV4FilePart => part.type === 'file' && part.mediaType.startsWith('image')
  );
}

function readCourseTopic(text: string): string | null {
  const match = COURSE_PATTERN.exec(text);
  if (!match?.[1]) return null;
  const topic = match[1]
    .replace(/\s+/g, ' ')
    .replace(/[.?!,\s]+$/, '')
    .trim();
  return topic.length > 0 ? topic : null;
}

function readCoursesFilter(text: string): CourseCardFilter | null {
  if (!/\b(show|list|see|what|which|how)\b/i.test(text)) return null;
  for (const [filter, pattern] of FILTER_PATTERNS) {
    if (pattern.test(text)) return filter;
  }
  return null;
}

function textParts(text: string): LanguageModelV4StreamPart[] {
  const words = text.split(/(?<=\s)/);
  return [
    { type: 'text-start', id: 'fake-text' },
    ...words.map((delta): LanguageModelV4StreamPart => ({ type: 'text-delta', id: 'fake-text', delta })),
    { type: 'text-end', id: 'fake-text' },
    FINISH_AFTER_TEXT
  ];
}

function toolCallParts(toolName: string, input: object): LanguageModelV4StreamPart[] {
  return [
    {
      type: 'tool-call',
      toolCallId: `fake-${toolName}`,
      toolName,
      input: JSON.stringify(input)
    },
    FINISH_AFTER_TOOL_CALL
  ];
}

function unwrapToolOutput(toolOutput: unknown): unknown {
  const isWrapped = typeof toolOutput === 'object' && toolOutput !== null && 'value' in toolOutput;
  return isWrapped ? Reflect.get(toolOutput, 'value') : toolOutput;
}

function planCourseSearchFollowUp(prompt: LanguageModelV4Prompt, toolOutput: unknown): LanguageModelV4StreamPart[] {
  const hit = readFakeCourseHit(unwrapToolOutput(toolOutput));
  if (hit) return textParts(buildFakeCourseHitAnswer(hit));
  return toolCallParts('web_search', { query: readLastUserText(prompt) });
}

function planWebSearchFollowUp(): LanguageModelV4StreamPart[] {
  const sources = FAKE_WEB_RESULTS.map(
    (page, index): LanguageModelV4StreamPart => ({
      type: 'source',
      sourceType: 'url',
      id: `fake-source-${index}`,
      url: page.url,
      title: page.title
    })
  );
  return [...sources, ...textParts(FAKE_WEB_ANSWER)];
}

function planToolFollowUp(prompt: LanguageModelV4Prompt): LanguageModelV4StreamPart[] {
  const last = prompt.at(-1);
  const toolResult = last?.role === 'tool' ? last.content.find((part) => part.type === 'tool-result') : undefined;
  if (toolResult?.toolName === 'search_my_courses') return planCourseSearchFollowUp(prompt, toolResult.output);
  if (toolResult?.toolName === 'web_search')
    return BRIEF_PATTERN.test(readLastUserText(prompt))
      ? toolCallParts('write_brief', FAKE_BRIEF)
      : planWebSearchFollowUp();
  if (toolResult?.toolName === 'write_brief') return textParts(FAKE_BRIEF_FOLLOW_UP);
  if (toolResult?.toolName === 'offer_course') return textParts(FAKE_COURSE_OFFER_FOLLOW_UP);
  if (toolResult?.toolName === 'offer_new_chat') return [FINISH_AFTER_TEXT];
  if (toolResult?.toolName === 'draw_diagram' || toolResult?.toolName === 'draw_chart')
    return textParts(FAKE_DIAGRAM_FOLLOW_UP);
  if (!toolResult || !FOLLOW_UP_TOOLS.has(toolResult.toolName)) return [FINISH_AFTER_TEXT];
  return textParts(buildFakeToolFollowUp(toolResult.output));
}

function planLearningReply(text: string, contextText: string): LanguageModelV4StreamPart[] | null {
  if (text.includes('<older-turns>')) return textParts(buildFakeSummaryText(text));
  if (text.includes('<quiz-attempt')) return textParts(buildFakeReviewText(text));
  if (!hasCourseContext(contextText)) return null;
  const moduleReference = MODULE_READ_PATTERN.exec(text)?.[1];
  if (moduleReference) return toolCallParts('read_module', { module: moduleReference });
  const query = COURSE_SEARCH_PATTERN.exec(text)?.[1];
  if (query) return toolCallParts('search_course', { query: query.replace(/[.?!]+$/, '') });
  return null;
}

function planImageReply(text: string, contextText: string, images: LanguageModelV4FilePart[]) {
  if (text.includes(CAPTION_REQUEST)) return textParts(buildFakeCaption(images));
  if (BRIEF_PATTERN.test(text)) return toolCallParts('write_brief', { ...FAKE_BRIEF, sources: [], basis: 'material' });
  const answer = hasCourseContext(contextText) ? buildFakeCourseAnswer(contextText, text) : FALLBACK_TEXT;
  return textParts(`${describeFakeImages(images.length)}\n\n${answer}`);
}

function planFakeReply(prompt: LanguageModelV4Prompt): LanguageModelV4StreamPart[] {
  if (prompt.at(-1)?.role === 'tool') return planToolFollowUp(prompt);
  const text = readLastUserText(prompt);
  const contextText = readContextText(prompt);
  const hasSubject = hasCourseContext(contextText) || readTopicBriefTitle(contextText) !== null;
  if (hasSubject && NEW_SUBJECT_PATTERN.test(text))
    return [
      ...textParts(FAKE_NEW_SUBJECT_ANSWER).slice(0, -1),
      ...toolCallParts('offer_new_chat', { question: text.trim() })
    ];
  const learning = planLearningReply(text, contextText);
  if (learning) return learning;
  const images = listLastUserImages(prompt);
  if (images.length > 0) return planImageReply(text, contextText, images);
  const topic = readCourseTopic(text);
  if (topic) return toolCallParts('create_course_request', { topic });
  const learnTopic = LEARN_PATTERN.exec(text)?.[1];
  if (learnTopic) return toolCallParts('offer_course', { topic: learnTopic });
  const briefTitle = readTopicBriefTitle(contextText);
  if (briefTitle && BRIEF_TO_COURSE_PATTERN.test(text))
    return toolCallParts('create_course_request', { topic: briefTitle });
  if (BRIEF_PATTERN.test(text)) return toolCallParts('web_search', { query: text.trim() });
  const filter = readCoursesFilter(text);
  if (filter) return toolCallParts('show_courses', { filter });
  if (CHART_PATTERN.test(text)) return toolCallParts('draw_chart', FAKE_CHART);
  if (DIAGRAM_PATTERN.test(text)) return toolCallParts('draw_diagram', FAKE_DIAGRAM);
  if (hasCourseContext(contextText)) return textParts(buildFakeCourseAnswer(contextText, text));
  if (QUESTION_PATTERN.test(text)) return toolCallParts('search_my_courses', { query: text.trim() });
  return textParts(FALLBACK_TEXT);
}

export function fakeChatModel() {
  return new MockLanguageModelV4({
    provider: 'deeply-fake',
    modelId: FAKE_MODEL_ID,
    doStream: async ({ prompt }) => ({
      stream: simulateReadableStream({
        chunks: [{ type: 'stream-start', warnings: [] }, ...planFakeReply(prompt)],
        chunkDelayInMs: CHUNK_MILLISECONDS
      })
    })
  });
}
