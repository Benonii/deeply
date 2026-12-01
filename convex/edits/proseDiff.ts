import { buildWordRuns, diffSequence, measureSimilarity, toWordPieces } from './textDiff';

import type { WordPiece, WordRun } from './types';

const SENTENCE_PAIRING_SIMILARITY = 0.7;

export function splitSentenceChunks(text: string): string[] {
  return text.split(/(?<=[.!?]\s+|\n)(?=[^\s])/).filter((chunk) => chunk.length > 0);
}

function isSameSentence(left: string, right: string): boolean {
  return left.trim() === right.trim();
}

function compareSentences(removed: string[], added: string[]): WordRun[] {
  const runs: WordRun[] = [];
  const pairedCount = Math.min(removed.length, added.length);
  for (let index = 0; index < pairedCount; index += 1) {
    const before = removed[index] as string;
    const after = added[index] as string;
    if (measureSimilarity(before, after) >= SENTENCE_PAIRING_SIMILARITY) runs.push(...buildWordRuns(before, after));
    else runs.push({ mark: 'change', removed: before, added: after });
  }
  const leftover = {
    removed: removed.slice(pairedCount).join(''),
    added: added.slice(pairedCount).join('')
  };
  if (leftover.removed || leftover.added) runs.push({ mark: 'change', ...leftover });
  return runs;
}

function mergeRuns(runs: WordRun[]): WordRun[] {
  const merged: WordRun[] = [];
  for (const run of runs) {
    const last = merged.at(-1);
    if (last?.mark === 'same' && run.mark === 'same') last.text = `${last.text}${run.text}`;
    else if (last?.mark === 'change' && run.mark === 'change') {
      last.removed = `${last.removed}${run.removed}`;
      last.added = `${last.added}${run.added}`;
    } else merged.push({ ...run });
  }
  return merged;
}

export function diffProse(before: string, after: string): WordPiece[] {
  const runs: WordRun[] = [];
  let region = { removed: [] as string[], added: [] as string[] };
  const closeRegion = () => {
    runs.push(...compareSentences(region.removed, region.added));
    region = { removed: [], added: [] };
  };
  for (const step of diffSequence(splitSentenceChunks(before), splitSentenceChunks(after), isSameSentence)) {
    if (step.mark !== 'same') {
      region[step.mark].push(step.entry);
      continue;
    }
    closeRegion();
    runs.push({ mark: 'same', text: step.entry });
  }
  closeRegion();
  return toWordPieces(mergeRuns(runs));
}
