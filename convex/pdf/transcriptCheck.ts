import { removeFigureLines } from './transcripts';
import { isTableLine, joinPageLines, listWordPairs } from './words';
import { listWords, normalizePageText, removeLatexCommands } from './words';

import type { PageWord, TranscriptProblems } from './types';

const WINDOW_PAIRS = 10;

const UNMATCHED_PAIRS_IN_WINDOW = 7;

const PROSE_LINE_WORDS = 4;

const PASSAGE_MAX_CHARACTERS = 300;

const PASSAGE_LIMIT = 8;

const CHECKED_NUMBER = /\d+\.\d+|\d{2,}/g;

const TABLE_NUMBER_SHARE = 0.4;

const REORDERED_WORD_SHARE = 0.8;

const isProseLine = (line: string) => listWords(line).length >= PROSE_LINE_WORDS;

function markUnmatchedPairs(words: PageWord[], knownPairs: Set<string>): boolean[] {
  return words.slice(1).map((pageWord, index) => !knownPairs.has(`${words[index].word} ${pageWord.word}`));
}

function markUnmatchedWindows(isUnmatched: boolean[]): boolean[] {
  const windowPairs = Math.min(WINDOW_PAIRS, isUnmatched.length);
  const threshold = Math.min(UNMATCHED_PAIRS_IN_WINDOW, windowPairs);
  const isInWindow = isUnmatched.map(() => false);
  for (let start = 0; start + windowPairs <= isUnmatched.length; start++) {
    const unmatchedCount = isUnmatched.slice(start, start + windowPairs).filter(Boolean).length;
    if (unmatchedCount >= threshold) isInWindow.fill(true, start, start + windowPairs);
  }
  return isUnmatched.map((isPairUnmatched, index) => isPairUnmatched && isInWindow[index]);
}

function listPassages(words: PageWord[], isMarked: boolean[]): PageWord[][] {
  const ranges: { firstWord: number; lastWord: number }[] = [];
  isMarked.forEach((isPairMarked, index) => {
    if (!isPairMarked) return;
    const open = ranges.at(-1);
    if (open && index - open.lastWord < WINDOW_PAIRS) open.lastWord = index + 1;
    else ranges.push({ firstWord: index, lastWord: index + 1 });
  });
  return ranges.map(({ firstWord, lastWord }) => words.slice(firstWord, lastWord + 1));
}

function readShare(words: PageWord[], isCounted: (word: string) => boolean): number {
  return words.filter(({ word }) => isCounted(word)).length / words.length;
}

function isReorderedTable(passage: PageWord[], knownWords: Set<string>): boolean {
  if (readShare(passage, (word) => /^\d/.test(word)) < TABLE_NUMBER_SHARE) return false;
  return readShare(passage, (word) => knownWords.has(word)) >= REORDERED_WORD_SHARE;
}

function findUnmatchedPassages(text: string, known: PageWord[]): string[] {
  const words = listWords(text);
  if (words.length < UNMATCHED_PAIRS_IN_WINDOW) return [];
  const knownWords = new Set(known.map(({ word }) => word));
  return listPassages(words, markUnmatchedWindows(markUnmatchedPairs(words, listWordPairs(known))))
    .filter((passage) => !isReorderedTable(passage, knownWords))
    .slice(0, PASSAGE_LIMIT)
    .map((passage) => text.slice(passage[0].start, passage[passage.length - 1].end))
    .map((passage) => passage.replace(/\s+/g, ' ').slice(0, PASSAGE_MAX_CHARACTERS));
}

function findInventedNumbers(transcript: string, ownText: string): string[] {
  const ownCharacters = ownText.replace(/\s+/g, '');
  const numbers = new Set(transcript.match(CHECKED_NUMBER) ?? []);
  return [...numbers].filter((number) => !ownCharacters.includes(number));
}

export function checkTranscript(ownLines: string[], text: string): TranscriptProblems {
  const ownText = joinPageLines(ownLines);
  const transcript = removeLatexCommands(normalizePageText(removeFigureLines(text)));
  const transcriptLines = transcript.split('\n');
  const prose = transcriptLines.filter((line) => !isTableLine(line)).join('\n');
  return {
    droppedPassages: findUnmatchedPassages(joinPageLines(ownLines.filter(isProseLine)), listWords(transcript)),
    inventedPassages: findUnmatchedPassages(prose, listWords(ownText)),
    inventedNumbers: findInventedNumbers(transcript, ownText)
  };
}

export function hasTranscriptProblems(problems: TranscriptProblems): boolean {
  return Object.values(problems).some((passages) => passages.length > 0);
}
