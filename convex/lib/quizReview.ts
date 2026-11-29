import { shorten } from '../checks/moduleText';
import { QUIZ_REVIEW_PART_TYPE } from './chatParts';
import { listModuleQuestions, readOptionLetter } from './quiz';

import type { ModulePack } from './courseSchema';
import type { QuizAttemptView, QuizQuestion, QuizReview } from './types';
import type { QuizReviewItem, QuizReviewSection } from './types';

const SUMMARY_MAX_LENGTH = 600;

const QUESTION_PREVIEW_LENGTH = 140;

function toReviewItem(question: QuizQuestion, choice: number, isCorrect: boolean): QuizReviewItem {
  return {
    questionId: question.id,
    question: question.question,
    pickedLetter: readOptionLetter(choice),
    pickedAnswer: question.options[choice] ?? '',
    correctLetter: readOptionLetter(question.answer),
    correctAnswer: question.options[question.answer] ?? '',
    isCorrect,
    explain: question.explain,
    sectionId: question.sectionId,
    sectionTitle: question.sectionTitle
  };
}

function listRereadSections(items: QuizReviewItem[]): QuizReviewSection[] {
  const sections = new Map<string, QuizReviewSection>();
  for (const item of items) {
    if (item.isCorrect || sections.has(item.sectionId)) continue;
    sections.set(item.sectionId, { sectionId: item.sectionId, sectionTitle: item.sectionTitle });
  }
  return [...sections.values()];
}

export function buildQuizReview(attempt: QuizAttemptView, pack: ModulePack, summary = ''): QuizReview {
  const questionById = new Map(listModuleQuestions(pack).map((question) => [question.id, question]));
  const items = attempt.answers.flatMap((answer) => {
    const question = questionById.get(answer.questionId);
    return question ? [toReviewItem(question, answer.choice, answer.isCorrect)] : [];
  });
  const review = {
    attemptId: attempt.attemptId,
    courseId: attempt.courseId,
    moduleId: attempt.moduleId,
    moduleNumber: pack.n,
    moduleTitle: pack.title,
    correct: items.filter((item) => item.isCorrect).length,
    total: items.length,
    summary: '',
    items,
    reread: listRereadSections(items)
  };
  return { ...review, summary: readReviewSummary(summary, review) };
}

function readReviewSummary(summary: string, review: QuizReview): string {
  const trimmed = summary.replace(/\s+/g, ' ').trim();
  return trimmed ? shorten(trimmed, SUMMARY_MAX_LENGTH) : formatFallbackSummary(review);
}

function countMisses(review: QuizReview): number {
  return review.total - review.correct;
}

export function formatFallbackSummary(review: QuizReview): string {
  const misses = countMisses(review);
  if (misses === 0) return `All ${review.total} right. Nothing to reread in this module.`;
  const firstMiss = review.items.find((item) => !item.isCorrect);
  const noun = misses === 1 ? 'One miss' : `${misses} misses`;
  return `${review.correct} of ${review.total} right. ${noun} to fix, starting with "${shorten(firstMiss?.question ?? '', QUESTION_PREVIEW_LENGTH)}".`;
}

function formatReviewItemLine(item: QuizReviewItem, index: number): string {
  const head = `Q${index + 1}: ${shorten(item.question, QUESTION_PREVIEW_LENGTH)}`;
  if (item.isCorrect) return `${head} You picked ${item.pickedLetter} "${item.pickedAnswer}", right.`;
  return `${head} You picked ${item.pickedLetter} "${item.pickedAnswer}", wrong. The answer is ${item.correctLetter} "${item.correctAnswer}". ${item.explain} (section "${item.sectionTitle}")`;
}

export function formatQuizReviewForModel(review: QuizReview): string {
  return [
    `Quiz review, module ${review.moduleNumber} "${review.moduleTitle}": ${review.correct} of ${review.total} right.`,
    ...review.items.map(formatReviewItemLine)
  ].join('\n');
}

export function buildQuizReviewPart(review: QuizReview) {
  return {
    type: QUIZ_REVIEW_PART_TYPE,
    toolCallId: `quiz-review-${review.attemptId}`,
    state: 'output-available',
    input: { attemptId: review.attemptId, moduleId: review.moduleId },
    output: review
  };
}
