import { collapseSpaces, listFinalQuiz, listQuickChecks } from '../moduleText';
import { shorten, stripMarks } from '../moduleText';
import { quizTransferThresholds } from '../quizTransfer/thresholds';
import { quizRepeatsThresholds } from './thresholds';

import type { ModulePack } from '../../lib/courseSchema';
import type { ComparedQuestion, QuestionKind, QuestionRepeat, QuizQuestion } from '../types';

const COMMON_WORDS = new Set(quizTransferThresholds.commonWords);

const WORD = /[\p{L}\p{N}_]+/gu;

const SENTENCE_BREAK = /(?<=[.!?።፧])\s+/u;

const WORD_ENDING = /(?<=[a-z]{3})(ing|ed|es|s)$/;

function listWords(text: string): Set<string> {
  const words = stripMarks(text).toLowerCase().match(WORD) ?? [];
  return new Set(words.filter((word) => !COMMON_WORDS.has(word)).map((word) => word.replace(WORD_ENDING, '')));
}

function measureSharedWords(first: Set<string>, second: Set<string>): number {
  const total = first.size + second.size;
  if (total === 0) return 0;
  return (2 * [...first].filter((word) => second.has(word)).length) / total;
}

function normalizeText(text: string): string {
  return collapseSpaces(stripMarks(text)).toLowerCase();
}

export function quoteQuestion({ question }: ComparedQuestion): string {
  return `"${shorten(stripMarks(question), quizRepeatsThresholds.questionCharsInFixNote)}"`;
}

function hasSameOptions(first: ComparedQuestion, second: ComparedQuestion): boolean {
  const sortOptions = (question: ComparedQuestion) => JSON.stringify(question.options.map(normalizeText).sort());
  return sortOptions(first) === sortOptions(second);
}

function hasSameAnswer(first: ComparedQuestion, second: ComparedQuestion): boolean {
  const readAnswer = (question: ComparedQuestion) => normalizeText(question.options[question.answer] ?? '');
  return readAnswer(first) === readAnswer(second);
}

function containsText(first: ComparedQuestion, second: ComparedQuestion): boolean {
  const [firstText, secondText] = [normalizeText(first.question), normalizeText(second.question)];
  return firstText.includes(secondText) || secondText.includes(firstText);
}

function readAskedSentence({ question }: ComparedQuestion): string {
  const sentences = collapseSpaces(stripMarks(question)).split(SENTENCE_BREAK);
  const askedSentences = sentences.filter((sentence) => sentence.endsWith('?'));
  return askedSentences.at(-1) ?? sentences[sentences.length - 1];
}

function sharesMostWords(first: string, second: string): boolean {
  if (normalizeText(first) === normalizeText(second)) return true;
  return measureSharedWords(listWords(first), listWords(second)) >= quizRepeatsThresholds.sharedWordsToRepeat;
}

function asksSameThing(first: ComparedQuestion, second: ComparedQuestion): boolean {
  const readAnswer = (question: ComparedQuestion) => question.options[question.answer] ?? '';
  return (
    sharesMostWords(readAskedSentence(first), readAskedSentence(second)) ||
    sharesMostWords(readAnswer(first), readAnswer(second))
  );
}

function isRepeat(first: ComparedQuestion, second: ComparedQuestion, sharedWords: number): boolean {
  if (Math.min(first.words.size, second.words.size) >= quizRepeatsThresholds.fewestWordsToCompare) {
    if (containsText(first, second)) return true;
    return sharedWords >= quizRepeatsThresholds.sharedWordsToRepeat && asksSameThing(first, second);
  }
  if (normalizeText(first.question) !== normalizeText(second.question)) return false;
  return hasSameOptions(first, second) || hasSameAnswer(first, second);
}

function toComparedQuestions(pack: ModulePack, kind: QuestionKind, questions: QuizQuestion[]): ComparedQuestion[] {
  return questions.map((question) => ({
    ...question,
    kind,
    moduleTitle: pack.title,
    words: listWords(question.question)
  }));
}

function listComparedChecks(pack: ModulePack): ComparedQuestion[] {
  return toComparedQuestions(pack, 'quick check', listQuickChecks(pack));
}

function listComparedQuiz(pack: ModulePack): ComparedQuestion[] {
  return toComparedQuestions(pack, 'quiz question', listFinalQuiz(pack));
}

function findClosestRepeat(repeated: ComparedQuestion, originals: ComparedQuestion[]): QuestionRepeat[] {
  const [closest] = originals
    .map((original) => ({ repeated, original, sharedWords: measureSharedWords(repeated.words, original.words) }))
    .filter(({ original, sharedWords }) => isRepeat(repeated, original, sharedWords))
    .sort((left, right) => right.sharedWords - left.sharedWords);
  return closest ? [closest] : [];
}

export function findQuizRepeats(pack: ModulePack, otherModules: ModulePack[]): QuestionRepeat[] {
  const ownChecks = listComparedChecks(pack);
  const everyCheck = [...ownChecks, ...otherModules.flatMap(listComparedChecks)];
  const otherQuizzes = otherModules.flatMap(listComparedQuiz);
  return [
    ...listComparedQuiz(pack).flatMap((question) => findClosestRepeat(question, everyCheck)),
    ...ownChecks.flatMap((quickCheck) => findClosestRepeat(quickCheck, otherQuizzes))
  ];
}
