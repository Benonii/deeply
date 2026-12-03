import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { QuizReviewItemRow } from './QuizReviewItemRow';

import type { QuizReviewItem } from '../../convex/lib/types';

const missedItem: QuizReviewItem = {
  questionId: 'derive-keys-q1',
  question: 'What does `pbkdf2_sha256(password, salt)` return?',
  pickedLetter: 'A',
  pickedAnswer: 'The `password` itself',
  correctLetter: 'B',
  correctAnswer: 'A **derived key**',
  isCorrect: false,
  explain: 'It stretches the password into a key with `iterations` rounds.',
  sectionId: 'derive-keys',
  sectionTitle: 'Deriving keys'
};

function renderRow(reviewItem: QuizReviewItem): string {
  return renderToStaticMarkup(createElement(QuizReviewItemRow, { reviewItem, number: 1, onReread: () => {} }));
}

describe('a quiz review row in the chat', () => {
  it('renders inline code and bold in the question, answers and feedback instead of raw markdown', () => {
    const html = renderRow(missedItem);
    assert.doesNotMatch(html, /`|\*\*/);
    assert.match(html, /<code class="ic">pbkdf2_sha256\(password, salt\)<\/code>/);
    assert.match(html, /<code class="ic">password<\/code>/);
    assert.match(html, /<strong>derived key<\/strong>/);
    assert.match(html, /<code class="ic">iterations<\/code>/);
  });
});
