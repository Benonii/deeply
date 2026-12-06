import { diagramHelpsThresholds } from './thresholds';

import type { ReaderQuestion } from '../../lib/types';
import type { AnswerGrade } from '../types';

const FILLER_WORDS = new Set(['a', 'an', 'the', 'of', 'to', 'in', 'on', 'by', 'for', 'and', 'it', 'its', 'is', 'are']);

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

function normalizeWord(word: string): string {
  const number = NUMBER_WORDS.indexOf(word);
  if (number >= 0) return String(number);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

export function listContentWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['’]s\b/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 0 && !FILLER_WORDS.has(word))
    .map(normalizeWord);
}

export function isAnswerCorrect(expected: string, answered: string): boolean {
  const expectedWords = listContentWords(expected);
  if (expectedWords.length === 0) return false;
  const answeredWords = new Set(listContentWords(answered));
  return expectedWords.every((word) => answeredWords.has(word));
}

export function gradeAnswers(questions: ReaderQuestion[], answers: string[]): AnswerGrade {
  const missed = questions.flatMap((question, index) => {
    const answered = answers[index] ?? '';
    if (isAnswerCorrect(question.answer, answered)) return [];
    return [{ question: question.question, expected: question.answer, answered }];
  });
  return { correct: questions.length - missed.length, total: questions.length, missed };
}

export const isGradePassing = (grade: AnswerGrade): boolean =>
  grade.total === 0 || grade.correct / grade.total >= diagramHelpsThresholds.passAt;
