import { quizTransferThresholds } from '../checks/quizTransfer/thresholds';

const COMMON_WORDS = new Set(quizTransferThresholds.commonWords);

const STEM_MINIMUM_LENGTH = 4;

function listWords(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}_+#]+/gu) ?? [];
}

function readStem(word: string): string {
  const stem = word.replace(/(?:ing|ed|es|s)$/, '');
  return stem.length >= STEM_MINIMUM_LENGTH ? stem : word;
}

export function listTopicWords(topic: string): string[] {
  return [...new Set(listWords(topic).filter((word) => !COMMON_WORDS.has(word)))];
}

export function buildTopicQuery(topicWords: string[]): string {
  return [...new Set([...topicWords, ...topicWords.map(readStem)])].join(' ');
}

export function mentionsEveryWord(text: string, topicWords: string[]): boolean {
  const textWords = listWords(text);
  return topicWords.map(readStem).every((stem) => {
    if (stem.length < STEM_MINIMUM_LENGTH) return textWords.includes(stem);
    return textWords.some((word) => word.startsWith(stem));
  });
}
