import { listTeachingFields, listQuizQuestions, shorten, stripMarks } from '../moduleText';
import { quizTransferThresholds } from './thresholds';
import type { ModulePack } from '../../lib/courseSchema';
import type { CheckInput, CheckModule, CheckOutcome, CheckProblem } from '../types';

const COMMON_WORDS = new Set(quizTransferThresholds.commonWords);

const LITERAL = /[A-Za-z0-9_][A-Za-z0-9_.]*[A-Za-z0-9_]/g;

const CALLED_NAME = /([A-Za-z_][A-Za-z0-9_]*)\s*\(/g;

const DECLARED_NAME = /(?:\bdef|\bfunction\*?|\bclass|\bconst|\blet|\bvar)\s+([A-Za-z_][A-Za-z0-9_]*)/g;

function listContentWords(text: string): string[] {
  return (
    stripMarks(text)
      .toLowerCase()
      .match(/[a-z0-9_]+/g) ?? []
  ).filter((word) => word.length > 1 && !COMMON_WORDS.has(word));
}

function listPhrases(text: string): Set<string> {
  const words = listContentWords(text);
  const phrases = new Set<string>();
  const length = quizTransferThresholds.phraseLength;
  for (let start = 0; start + length <= words.length; start += 1)
    phrases.add(words.slice(start, start + length).join(' '));
  return phrases;
}

function isLiteral(token: string): boolean {
  if (token.length < quizTransferThresholds.shortestLiteral) return false;
  if (/\d.*\d/.test(token)) return true;
  if (/[a-z]\d|\d[a-z]/i.test(token)) return true;
  return token.includes('_') || /[a-z][A-Z]/.test(token);
}

function listLiterals(text: string): Set<string> {
  return new Set((stripMarks(text).match(LITERAL) ?? []).filter(isLiteral).map((token) => token.toLowerCase()));
}

function listCalledNames(text: string): Set<string> {
  return new Set([...stripMarks(text).matchAll(CALLED_NAME)].map((match) => match[1]));
}

function listDeclaredNames(text: string): Set<string> {
  return new Set([...text.matchAll(DECLARED_NAME)].map((match) => match[1]));
}

function listTermVocabulary({ pack, map, termsTaughtEarlier }: CheckInput): Set<string> {
  const names = [
    ...(pack.glossary ?? []).flatMap((term) => [term.term, term.id]),
    ...(termsTaughtEarlier ?? []).flatMap((term) => [term.term, term.id]),
    ...map.concepts.map((concept) => concept.name)
  ];
  return new Set(names.flatMap((name) => name.toLowerCase().match(/[a-z0-9_]+/g) ?? []));
}

function isOnlyTermWords(phrase: string, vocabulary: Set<string>): boolean {
  return phrase.split(' ').every((word) => vocabulary.has(word));
}

function readLessonText(pack: ModulePack): string {
  return listTeachingFields(pack)
    .map((field) => field.text)
    .join('\n');
}

function intersect(question: Set<string>, lesson: Set<string>, keep: (entry: string) => boolean): string[] {
  return [...question].filter((entry) => lesson.has(entry) && keep(entry));
}

function checkQuizTransfer(input: CheckInput): CheckOutcome {
  const lessonText = readLessonText(input.pack);
  const lessonPhrases = listPhrases(lessonText);
  const lessonLiterals = listLiterals(lessonText);
  const lessonFunctions = listDeclaredNames(lessonText);
  const vocabulary = listTermVocabulary(input);
  const problems: CheckProblem[] = [];
  const notes: string[] = [];
  for (const question of listQuizQuestions(input.pack)) {
    const phrases = intersect(
      listPhrases(question.question),
      lessonPhrases,
      (phrase) => !isOnlyTermWords(phrase, vocabulary)
    );
    const literals = intersect(listLiterals(question.question), lessonLiterals, (literal) => !vocabulary.has(literal));
    const calls = intersect(listCalledNames(question.question), lessonFunctions, () => true).map((name) => `${name}()`);
    const isCopied =
      calls.length > 0 ||
      phrases.length >= quizTransferThresholds.sharedPhrasesToFlag ||
      literals.length >= quizTransferThresholds.sharedLiteralsToFlag;
    if (!isCopied) continue;
    const shared = [...calls, ...literals, ...phrases.map((phrase) => `"${phrase}"`)]
      .slice(0, quizTransferThresholds.examplesInMessage)
      .join(', ');
    const shown = shorten(question.question, quizTransferThresholds.questionCharsInMessage);
    problems.push({
      where: question.where,
      message: `quiz ${question.position} reuses the lesson's scenario: ${shared}`
    });
    notes.push(
      `quiz ${question.position} ("${shown}") repeats the lesson's own example (${shared}); test the same idea on a new scenario with different names, numbers and setting, so the learner has to transfer it`
    );
  }
  return { pass: problems.length === 0, problems, fixNote: notes.join('; ') };
}

export const quizTransferCheck: CheckModule = {
  checkId: 'quiz-transfer',
  version: '1.0.0',
  stage: 'code',
  run: checkQuizTransfer
};
