import { collapseSpaces, shorten } from '../checks/moduleText';

import type { LanguageModelV4Prompt } from '@ai-sdk/provider';
import type { ChatChart, ChatDiagram } from '../lib/types';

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

export const FAKE_DIAGRAM_FOLLOW_UP = `Step through it with the arrows. ${FIXTURE_NOTE}`;

export const FAKE_DIAGRAM: ChatDiagram = {
  title: 'Reusing a nonce leaks the other plaintext',
  caption: 'S is the keystream. Both messages were sealed with the same key and nonce, so both use S.',
  nodes: [
    { id: 'alice-plaintext', label: 'Alice plaintext', sub: 'A', column: 0, row: 0, tone: 'yellow' },
    { id: 'keystream', label: 'Keystream', sub: 'S', column: 0, row: 1, tone: 'purple' },
    { id: 'bob-plaintext', label: 'Bob plaintext', sub: 'B', column: 0, row: 2, tone: 'red' },
    { id: 'alice-ciphertext', label: 'Alice ciphertext', sub: 'A ⊕ S', column: 1, row: 0, tone: 'yellow' },
    { id: 'bob-ciphertext', label: 'Bob ciphertext', sub: 'B ⊕ S', column: 1, row: 2, tone: 'red' },
    { id: 'both-ciphertexts', label: 'Both XORed', sub: 'A ⊕ B', column: 2, row: 1, tone: 'plain' },
    { id: 'bob-recovered', label: 'Bob recovered', sub: '(A ⊕ B) ⊕ A = B', column: 3, row: 1, tone: 'red' }
  ],
  edges: [
    { id: 'alice-sealed', from: 'alice-plaintext', to: 'alice-ciphertext', label: '⊕ S' },
    { id: 'bob-sealed', from: 'bob-plaintext', to: 'bob-ciphertext', label: '⊕ S' },
    { id: 'alice-combined', from: 'alice-ciphertext', to: 'both-ciphertexts' },
    { id: 'bob-combined', from: 'bob-ciphertext', to: 'both-ciphertexts' },
    { id: 'known-plaintext', from: 'both-ciphertexts', to: 'bob-recovered', label: '⊕ A' }
  ],
  steps: [
    {
      title: 'One keystream, two messages',
      text: 'The same key and nonce make the same keystream S, so both messages are XORed with S.',
      nodes: ['alice-plaintext', 'keystream', 'bob-plaintext'],
      edges: ['alice-sealed', 'bob-sealed']
    },
    {
      title: 'The attacker sees two ciphertexts',
      text: 'Alice sends A ⊕ S and Bob sends B ⊕ S.',
      nodes: ['alice-ciphertext', 'bob-ciphertext']
    },
    {
      title: 'XOR them together',
      text: 'S ⊕ S is zero, so the keystream cancels out and A ⊕ B is left.',
      nodes: ['both-ciphertexts'],
      edges: ['alice-combined', 'bob-combined']
    },
    {
      title: 'Use the known plaintext',
      text: 'XOR with A, which the attacker knows. A ⊕ A is zero, so only B remains.',
      nodes: ['bob-recovered'],
      edges: ['known-plaintext']
    }
  ]
};

export const FAKE_CHART: ChatChart = {
  title: 'Chance of a repeated random nonce',
  caption: 'Random nonces start to repeat once you send about the square root of all possible nonces.',
  kind: 'line',
  xAxisLabel: 'messages sealed (powers of 2)',
  yAxisLabel: 'chance of a repeat (%)',
  categories: ['2^24', '2^28', '2^32', '2^40', '2^44', '2^46', '2^48'],
  series: [
    { name: '96-bit nonce', values: [0, 0, 0, 0.001, 0.195, 3.077, 39.347] },
    { name: '64-bit nonce', values: [0.001, 0.195, 39.347, 100, 100, 100, 100] }
  ]
};
