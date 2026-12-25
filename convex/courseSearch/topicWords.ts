import { quizTransferThresholds } from '../checks/quizTransfer/thresholds';

const TOPIC_FILLER_WORDS = [
  'between',
  'compare',
  'compared',
  'difference',
  'differences',
  'versus',
  'vs',
  'work',
  'works'
];

const IGNORED_WORDS = new Set([...quizTransferThresholds.commonWords, ...TOPIC_FILLER_WORDS]);

const WORD_ENDING = /(?:ing|ed|es|e|(?<!s)s)$/;

const STEM_MINIMUM_LENGTH = 3;

function listWords(text: string): string[] {
  const words = text.toLowerCase().match(/[\p{L}\p{M}\p{N}_+#'’]+/gu) ?? [];
  return words.map((word) => word.replace(/^['’]+|['’].*$/g, '')).filter((word) => word.length > 0);
}

function readStem(word: string): string {
  const singular = word.replace(/ies$/, 'y');
  const stem = singular.replace(WORD_ENDING, '');
  return stem.length >= STEM_MINIMUM_LENGTH ? stem : singular;
}

export function listTopicWords(topic: string): string[] {
  return [...new Set(listWords(topic).filter((word) => !IGNORED_WORDS.has(word)))];
}

export function mentionsEveryWord(text: string, topicWords: string[]): boolean {
  const textStems = new Set(listWords(text).map(readStem));
  return topicWords.every((word) => textStems.has(readStem(word)));
}
