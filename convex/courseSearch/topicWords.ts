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

const PLURAL_ENDING = /(?<!s)s$/;

const VERB_ENDING = /(?:ing|ed|e)$/;

const DOUBLED_LETTER = /(\p{L})\1$/u;

const SEARCH_TERM_LIMIT = 16;

const STEM_MINIMUM_LENGTH = 3;

function listWords(text: string): string[] {
  const words = text.toLowerCase().match(/[\p{L}\p{M}\p{N}_+#'’]+/gu) ?? [];
  return words.map((word) => word.replace(/^['’]+|['’].*$/g, '')).filter((word) => word.length > 0);
}

function removeEnding(word: string, ending: RegExp): string {
  const shortened = word.replace(ending, '');
  return shortened.length >= STEM_MINIMUM_LENGTH ? shortened : word;
}

function readSingular(word: string): string {
  return removeEnding(word.replace(/ies$/, 'y'), PLURAL_ENDING);
}

function readStem(word: string): string {
  return removeEnding(removeEnding(readSingular(word), VERB_ENDING), DOUBLED_LETTER);
}

export function listTopicWords(topic: string): string[] {
  return [...new Set(listWords(topic).filter((word) => !IGNORED_WORDS.has(word)))];
}

export function mentionsEveryWord(text: string, topicWords: string[]): boolean {
  const textStems = new Set(listWords(text).map(readStem));
  return topicWords.every((word) => textStems.has(readStem(word)));
}

export function listSearchTerms(topicWords: string[]): string[] {
  const stems = topicWords.map(readStem);
  const singulars = topicWords.map(readSingular);
  const plurals = singulars.map((singular) =>
    /[^aeiou]y$/.test(singular) ? singular.replace(/y$/, 'ies') : `${singular}s`
  );
  const terms = [...topicWords, ...singulars, ...plurals, ...stems, ...stems.map((stem) => `${stem}e`)];
  return [...new Set(terms)].slice(0, SEARCH_TERM_LIMIT);
}
