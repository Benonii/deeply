import { findQuizRepeats, quoteQuestion } from './compare';
import { leaveOutRepeats } from './leaveOut';

import type { ModulePack } from '../../lib/courseSchema';
import type { CheckInput, CheckModule, CheckOutcome, ComparedQuestion, QuestionRepeat } from '../types';

const REPEAT_ADVICE =
  'Ask a question with a different answer. The same situation is fine, but changing the words, names or numbers is not enough.';

function describeRepeat({ original, sharedWords }: QuestionRepeat): string {
  const percent = Math.round(sharedWords * 100);
  return `repeats ${original.kind} ${original.position} in module "${original.moduleTitle}" (${percent}% of the words are the same)`;
}

function writeQuestionLine(question: ComparedQuestion): string {
  return `${question.kind === 'quiz question' ? 'Quiz' : 'Quick check'}: ${quoteQuestion(question)}`;
}

function writeRepeatNote(repeat: QuestionRepeat): string {
  const { repeated, original } = repeat;
  const name = repeated.kind === 'quiz question' ? 'Quiz question' : 'Quick check';
  return [
    `${name} ${repeated.position} ${describeRepeat(repeat)}.`,
    writeQuestionLine(repeated),
    writeQuestionLine(original),
    REPEAT_ADVICE
  ].join('\n');
}

export function checkQuizRepeats(pack: ModulePack, otherModules: ModulePack[]): CheckOutcome {
  const repeats = findQuizRepeats(pack, otherModules);
  return {
    pass: repeats.length === 0,
    problems: repeats.map((repeat) => ({ where: repeat.repeated.where, message: describeRepeat(repeat) })),
    fixNote: repeats.map(writeRepeatNote).join('\n\n'),
    ...(leaveOutRepeats(pack, otherModules) === null ? { shouldBlockPublishing: true } : {})
  };
}

function hasQuizList({ pack, otherModules = [] }: CheckInput): boolean {
  return [pack, ...otherModules].some((candidate) => candidate.quiz !== undefined);
}

export const quizRepeatsCheck: CheckModule = {
  checkId: 'quiz-repeats',
  version: '1.0.0',
  stage: 'code',
  appliesTo: hasQuizList,
  run: ({ pack, otherModules = [] }) => checkQuizRepeats(pack, otherModules)
};
