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

function listRereadSections(reviewItems: QuizReviewItem[]): QuizReviewSection[] {
  const sections = new Map<string, QuizReviewSection>();
  for (const reviewItem of reviewItems) {
    if (reviewItem.isCorrect || sections.has(reviewItem.sectionId)) continue;
    sections.set(reviewItem.sectionId, { sectionId: reviewItem.sectionId, sectionTitle: reviewItem.sectionTitle });
  }
  return [...sections.values()];
}

export function buildQuizReview(attempt: QuizAttemptView, pack: ModulePack, summary = ''): QuizReview {
  const questionById = new Map(listModuleQuestions(pack).map((question) => [question.id, question]));
  const reviewItems = attempt.answers.flatMap((answer) => {
    const question = questionById.get(answer.questionId);
    return question ? [toReviewItem(question, answer.choice, answer.isCorrect)] : [];
  });
  const review = {
    attemptId: attempt.attemptId,
    courseId: attempt.courseId,
    moduleId: attempt.moduleId,
    moduleNumber: pack.n,
    moduleTitle: pack.title,
    correct: reviewItems.filter((reviewItem) => reviewItem.isCorrect).length,
    total: reviewItems.length,
    summary: '',
    items: reviewItems,
    reread: listRereadSections(reviewItems)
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
  const firstMiss = review.items.find((reviewItem) => !reviewItem.isCorrect);
  const noun = misses === 1 ? 'One miss' : `${misses} misses`;
  return `${review.correct} of ${review.total} right. ${noun} to fix, starting with "${shorten(firstMiss?.question ?? '', QUESTION_PREVIEW_LENGTH)}".`;
}

function formatReviewItemLine(reviewItem: QuizReviewItem, index: number): string {
  const head = `Q${index + 1}: ${shorten(reviewItem.question, QUESTION_PREVIEW_LENGTH)}`;
  if (reviewItem.isCorrect) return `${head} You picked ${reviewItem.pickedLetter} "${reviewItem.pickedAnswer}", right.`;
  return `${head} You picked ${reviewItem.pickedLetter} "${reviewItem.pickedAnswer}", wrong. The answer is ${reviewItem.correctLetter} "${reviewItem.correctAnswer}". ${reviewItem.explain} (section "${reviewItem.sectionTitle}")`;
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
