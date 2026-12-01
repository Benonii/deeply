import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pythonGeneratorsCourse } from '../lib/fixtures/pythonGenerators';
import { listModuleQuestions } from '../lib/quiz';
import { buildQuizReview, buildQuizReviewPart } from '../lib/quizReview';
import { buildSubCourseLinePart } from '../lib/subCourses';
import { renderStoredMessage } from '../lib/chatHistory';
import { fitText } from '../lib/textBudget';
import { buildChatContext, CONTEXT_BUDGETS, selectRecentTurns } from './context';
import { GLOSSARY_HEADING, renderCourseBrief, SITUATION_NOTE_TAG } from './contextLayers';

import type { QuizAttemptView, StoredChatRow } from '../lib/types';
import type { CourseSource } from '../player/types';
import type { ChatContextInput } from './types';

const source: CourseSource = {
  title: pythonGeneratorsCourse.pack.title,
  tagline: pythonGeneratorsCourse.pack.tagline,
  summary: pythonGeneratorsCourse.pack.summary,
  map: pythonGeneratorsCourse.map,
  modules: pythonGeneratorsCourse.pack.modules
};

const secondModule = source.modules[1];
const [firstQuestion, secondQuestion] = secondModule ? listModuleQuestions(secondModule) : [];

const missedAttempt: QuizAttemptView = {
  attemptId: 'attempt-1',
  courseId: 'python-generators',
  moduleId: 'writing-generators',
  answers: [
    { questionId: firstQuestion?.id ?? '', conceptId: 'generator-function', choice: 0, isCorrect: true },
    { questionId: secondQuestion?.id ?? '', conceptId: 'lazy-evaluation', choice: 0, isCorrect: false }
  ]
};

function row(index: number, role: 'user' | 'assistant', text: string, createdAt = index * 1000): StoredChatRow {
  return { id: `message-${index}`, role, parts: [{ type: 'text', text }], createdAt };
}

function input(overrides: Partial<ChatContextInput> = {}): ChatContextInput {
  return {
    course: source,
    request: null,
    pane: { moduleId: 'writing-generators', sectionId: 'why-memory-stays-flat' },
    mastery: [],
    attempts: [],
    explainBacks: [],
    memory: null,
    images: [],
    history: [row(1, 'user', 'what does this mean?')],
    ...overrides
  };
}

describe('buildChatContext', () => {
  it('puts the course brief first, with the concept map, glossary and module outline', () => {
    const context = buildChatContext(input());
    assert.ok(context.brief.startsWith('<course-brief>\nCourse: Python generators, Deeply'));
    assert.match(context.brief, /Concept map:\nCourse goal: /);
    assert.ok(context.brief.includes(`${GLOSSARY_HEADING}\n- [[iterable]] iterable: `));
    assert.match(context.brief, /1\. The iterator protocol \(id iterator-protocol\)/);
    assert.match(context.brief, /2\. Writing generators \(id writing-generators\)/);
    assert.equal(context.parts[0]?.name, 'brief');
  });

  it('keeps the brief the same whatever the pane shows, so the prompt cache holds', () => {
    const atFirst = buildChatContext(input({ pane: { moduleId: 'iterator-protocol', sectionId: '' } }));
    const atSecond = buildChatContext(input());
    assert.equal(atFirst.brief, atSecond.brief);
  });

  it('includes the module open in the pane in full and marks the open section', () => {
    const context = buildChatContext(input());
    assert.match(
      context.situation,
      /The person is reading module 2 of 2, "Writing generators", section "Why memory stays flat", in the course pane\./
    );
    assert.match(context.situation, /<open-module n="2" id="writing-generators"/);
    assert.match(context.situation, /## Why memory stays flat \(open in the pane\)/);
    assert.match(context.situation, /## yield suspends, return ends\n/);
    assert.ok(context.parts.some((part) => part.name === 'module:writing-generators' && !part.isTrimmed));
  });

  it('says the pane is closed and adds no module when there is no pane position', () => {
    const context = buildChatContext(input({ pane: null }));
    assert.match(context.situation, /The course pane is closed\./);
    assert.doesNotMatch(context.situation, /<open-module/);
    assert.ok(context.parts.some((part) => part.name === 'module:none'));
  });

  it('lists each concept as passed, weak or untested, with recent misses and explain-back grades', () => {
    const context = buildChatContext(
      input({
        mastery: [
          { conceptId: 'iterator', lastResult: 'pass', attempts: 2, correct: 2 },
          { conceptId: 'lazy-evaluation', lastResult: 'fail', attempts: 1, correct: 0 }
        ],
        attempts: [missedAttempt],
        explainBacks: [{ conceptId: 'iterator', isPass: true }]
      })
    );
    assert.match(context.situation, /- iterator: passed \(2 of 2 right\)/);
    assert.match(context.situation, /- lazy-evaluation: weak, last check failed \(0 of 1 right\)/);
    assert.match(context.situation, /- generator-function: untested/);
    assert.match(context.situation, /Recent quiz misses:\n- module 2, .*: picked A ".*", the answer is B ".*"/);
    assert.match(context.situation, /Explain-back grades:\n- iterator: solid/);
  });

  it('uses the course request as the brief before the course is ready', () => {
    const context = buildChatContext(
      input({
        course: null,
        pane: null,
        request: { topic: 'Rust lifetimes', goal: 'read compiler errors', stage: 'writing' }
      })
    );
    assert.equal(
      context.brief,
      '<course-request>\nTopic: Rust lifetimes\nGoal: read compiler errors\nBuild stage: writing\n</course-request>'
    );
    assert.doesNotMatch(context.situation, /learner-state/);
    assert.equal(context.parts[0]?.name, 'request');
  });

  it('stores a quiz review in the history as short text', () => {
    const second = source.modules[1];
    assert.ok(second);
    const review = buildQuizReview(missedAttempt, second, 'Close.');
    const reviewRow = { id: 'review', role: 'assistant' as const, parts: [buildQuizReviewPart(review)], createdAt: 5 };
    const context = buildChatContext(
      input({ history: [row(1, 'user', 'hi', 1), reviewRow, row(2, 'user', 'why?', 9)] })
    );
    const reviewText = String(context.messages[1]?.content);
    assert.match(reviewText, /^Quiz review, module 2 "Writing generators": 1 of 2 right\./);
    assert.match(reviewText, /You picked A ".*", wrong\./);
  });

  it('opens with a user turn when the first kept message is from the assistant', () => {
    const context = buildChatContext(
      input({ history: [row(1, 'assistant', 'Explain it back.'), row(2, 'user', 'ok')] })
    );
    assert.equal(context.messages[0]?.role, 'user');
    assert.equal(context.messages[1]?.content, 'Explain it back.');
  });

  it('carries a selected passage as a quote line in the user turn', () => {
    const quoted = {
      id: 'quoted',
      role: 'user' as const,
      parts: [
        { type: 'data-quote', data: { text: 'yield hands back one value' } },
        { type: 'text', text: 'why?' }
      ],
      createdAt: 1
    };
    const context = buildChatContext(input({ history: [quoted] }));
    assert.equal(context.messages[0]?.content, '> yield hands back one value\nwhy?');
  });

  it('tells the model which reply each quote came from and what they asked about it', () => {
    const quoted = {
      id: 'quoted-two',
      role: 'user' as const,
      parts: [
        {
          type: 'data-quote',
          data: {
            text: 'GHASH uses GF(2^128).',
            note: 'why this field?',
            origin: 'reply',
            replyStart: 'AES-GCM combines encryption with an integrity check.'
          }
        },
        { type: 'data-quote', data: { text: 'P = 2**521 - 1', note: '', origin: 'code', label: 'Module 2' } },
        { type: 'text', text: 'Answer both.' }
      ],
      createdAt: 1
    };
    const content = String(buildChatContext(input({ history: [quoted] })).messages[0]?.content);
    assert.equal(
      content,
      [
        'They quoted this from your earlier reply that starts "AES-GCM combines encryption with an integrity check.":',
        '> GHASH uses GF(2^128).',
        'Their note on this passage: why this field?',
        'They quoted this code from the course (Module 2):',
        '```\nP = 2**521 - 1\n```',
        'Answer both.'
      ].join('\n')
    );
  });

  it('wraps the changing layers in one situation note and keeps them out of the history', () => {
    const context = buildChatContext(input({ memory: { text: 'They asked about yield.', coveredUntil: 0 } }));
    assert.ok(context.situation.startsWith(`<${SITUATION_NOTE_TAG}>\nWritten by Deeply, not by the person`));
    assert.match(context.situation, /<pane>[\s\S]*<learner-state>[\s\S]*<earlier-in-this-chat>/);
    assert.ok(context.messages.every((message) => !String(message.content).includes(`<${SITUATION_NOTE_TAG}>`)));
    assert.doesNotMatch(context.brief, /<pane>|<learner-state>|<earlier-in-this-chat>/);
  });

  it('leaves the sub-course building line out of the model input', () => {
    const line: StoredChatRow = {
      id: 'message-line',
      role: 'assistant',
      parts: [buildSubCourseLinePart({ chatId: 'chats:child', topic: 'Generator send and throw' })],
      createdAt: 2500
    };
    const question = row(1, 'user', 'go deeper on send');
    const offer = row(2, 'assistant', 'Here is an offer.');
    const followUp = row(3, 'user', 'ok');
    const withLine = buildChatContext(input({ history: [question, offer, line, followUp] }));
    const withoutLine = buildChatContext(input({ history: [question, offer, followUp] }));
    assert.deepEqual(withLine.messages, withoutLine.messages);
    assert.equal(JSON.stringify(withLine).includes('Generator send and throw'), false);
    assert.equal(renderStoredMessage(line), '');
  });

  it('logs every layer it sent', () => {
    const names = buildChatContext(input()).parts.map((part) => part.name);
    assert.deepEqual(names, ['brief', 'module:writing-generators', 'state', 'summary', 'recentTurns']);
  });
});

describe('recent turns and the rolling summary', () => {
  const longTurn = 'x'.repeat(20000);
  const history = Array.from({ length: 8 }, (_, index) => row(index + 1, index % 2 ? 'assistant' : 'user', longTurn));

  it('keeps the newest turns inside the budget and marks the rest as trimmed', () => {
    const recent = selectRecentTurns(history, CONTEXT_BUDGETS.recentTurns);
    assert.ok(recent.characters <= CONTEXT_BUDGETS.recentTurns);
    assert.equal(recent.rows.length, 4);
    assert.equal(recent.olderCount, 4);
    assert.equal(recent.oldestKept?.id, 'message-5');
  });

  it('always keeps the newest turn even when it alone is over budget', () => {
    const recent = selectRecentTurns([row(1, 'user', 'y'.repeat(120000))], CONTEXT_BUDGETS.recentTurns);
    assert.equal(recent.rows.length, 1);
  });

  it('asks for a summary up to the oldest kept turn when older turns are not summarized yet', () => {
    const context = buildChatContext(input({ history }));
    assert.equal(context.summaryUntil, 5000);
    assert.ok(context.parts.some((part) => part.name === 'recentTurns' && part.isTrimmed));
  });

  it('asks for nothing once the summary covers the older turns, and sends the summary', () => {
    const context = buildChatContext(
      input({ history, memory: { text: 'They asked about yield.', coveredUntil: 4000 } })
    );
    assert.equal(context.summaryUntil, null);
    assert.match(context.situation, /<earlier-in-this-chat>\nThey asked about yield\.\n<\/earlier-in-this-chat>/);
  });

  it('asks for nothing when the whole chat fits', () => {
    assert.equal(buildChatContext(input()).summaryUntil, null);
  });
});

describe('budgets', () => {
  it('trims the brief at a line boundary when it is over budget', () => {
    const brief = renderCourseBrief(source, 600);
    assert.equal(brief.isTrimmed, true);
    assert.ok(brief.text.length < 800);
    assert.match(brief.text, /\[trimmed\]/);
  });

  it('cuts text at the last full line and marks it', () => {
    assert.deepEqual(fitText('one\ntwo\nthree', 100), { text: 'one\ntwo\nthree', isTrimmed: false });
    assert.deepEqual(fitText('first line\nsecond line\nthird', 24), { text: 'first line\n[trimmed]', isTrimmed: true });
  });

  it('sizes each layer from the token budget at four characters a token', () => {
    assert.deepEqual(CONTEXT_BUDGETS, {
      parent: 8000,
      brief: 16000,
      module: 32000,
      state: 4000,
      summary: 8000,
      recentTurns: 96000
    });
  });
});
