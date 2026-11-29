import { collapseSpaces, shorten } from '../checks/moduleText';

import type { LanguageModelV4Prompt } from '@ai-sdk/provider';

const PREVIEW_LENGTH = 220;

const SUMMARY_LINE_LIMIT = 6;

const FIXTURE_NOTE = 'This reply came from the offline fixture model.';

export function readTag(text: string, tag: string): string {
  const match = new RegExp(`<${tag}[^>]*>\\n?([\\s\\S]*?)</${tag}>`).exec(text);
  return match?.[1]?.trim() ?? '';
}

function readTagAttribute(text: string, tag: string, attribute: string): string {
  const match = new RegExp(`<${tag}[^>]*\\s${attribute}="([^"]*)"`).exec(text);
  return match?.[1] ?? '';
}

export function readSystemText(prompt: LanguageModelV4Prompt): string {
  return prompt
    .filter((message) => message.role === 'system')
    .map((message) => message.content)
    .join('\n\n');
}

export function buildFakeReviewText(userText: string): string {
  const attempt = readTag(userText, 'quiz-attempt');
  const misses = attempt
    .split('\n')
    .filter((line) => line.includes(', wrong. The answer is '))
    .map((line) => {
      const question = /^Q\d+: (.*?) You picked/.exec(line)?.[1] ?? '';
      const answer = / The answer is ([A-E]) "([^"]*)"/.exec(line);
      return `On "${shorten(question, 90)}", the right pick is ${answer?.[1] ?? '?'}, "${answer?.[2] ?? ''}".`;
    });
  if (misses.length === 0)
    return `You got every question in module ${readTagAttribute(userText, 'quiz-attempt', 'module')} right. ${FIXTURE_NOTE}`;
  return `You had most of it. ${misses.join(' ')} ${FIXTURE_NOTE}`;
}

export function buildFakeSummaryText(userText: string): string {
  const earlier = readTag(userText, 'earlier-summary');
  const lines = readTag(userText, 'older-turns')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, SUMMARY_LINE_LIMIT)
    .map((line) => `- ${shorten(line, 120)}`);
  const previous = earlier && earlier !== 'None yet.' ? `${earlier}\n` : '';
  return `${previous}${lines.join('\n')}`;
}

const GLOSSARY_LINE = /^- \[\[([^\]]+)\]\] ([^:\n]+):/m;

const FIXTURE_DEFINITION = '[[fixture model::a stand-in that answers without calling a real model]]';

function readFirstGlossaryMark(systemText: string): string {
  const match = GLOSSARY_LINE.exec(readTag(systemText, 'course-brief'));
  return match?.[1] && match[2] ? `[[${match[1]}|${match[2].trim()}]]` : '';
}

function listCourseAnswerLines(systemText: string, quote: string, question: string): string[] {
  const title = readTagAttribute(systemText, 'open-module', 'title');
  const termMark = readFirstGlossaryMark(systemText);
  return [
    title ? `- The open module is "${title}".` : '- The pane is closed.',
    quote ? `- You selected: "${shorten(quote, 160)}".` : '',
    `- You asked: ${shorten(question, 160)}`,
    termMark ? `- A term from this course: ${termMark}.` : ''
  ].filter((line) => line.length > 0);
}

export function buildFakeCourseAnswer(systemText: string, userText: string): string {
  const pane = collapseSpaces(readTag(systemText, 'pane'));
  const quote = userText
    .split('\n')
    .filter((line) => line.startsWith('> '))
    .map((line) => line.slice(2))
    .join(' ');
  const question = userText
    .split('\n')
    .filter((line) => !line.startsWith('> '))
    .join(' ');
  const moduleId = readTagAttribute(systemText, 'open-module', 'id');
  return [
    `**From the course.** ${pane}`,
    listCourseAnswerLines(systemText, quote, question).join('\n'),
    `A ${FIXTURE_DEFINITION} wrote this reply. It read \`${moduleId || 'no module'}\` for you.`,
    '```text\nreply: fixture\n```',
    FIXTURE_NOTE
  ].join('\n\n');
}

export function buildFakeToolFollowUp(toolOutput: unknown): string {
  return `From the course: ${shorten(JSON.stringify(toolOutput ?? null), PREVIEW_LENGTH)}`;
}

export function hasCourseContext(systemText: string): boolean {
  return systemText.includes('<course-brief>');
}
