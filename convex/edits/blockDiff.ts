import { diffLines, diffSequence, measureSimilarity } from './textDiff';
import { diffProse } from './proseDiff';

import type { BlockDiffEntry, CardBlock, SequenceStep, TextDiff } from './types';

const PAIRING_SIMILARITY = 0.35;

function isSameBlock(left: CardBlock, right: CardBlock): boolean {
  return left.type === right.type && left.text === right.text;
}

export function isCodeBlock(block: CardBlock): boolean {
  return block.type === 'code';
}

export function diffBlockText(before: CardBlock, after: CardBlock): TextDiff {
  if (isCodeBlock(after)) return { kind: 'lines', lines: diffLines(before.text, after.text) };
  return { kind: 'words', pieces: diffProse(before.text, after.text) };
}

function findBestPartner(removed: CardBlock[], start: number, added: CardBlock): number | null {
  let best: { index: number; similarity: number } | null = null;
  for (let index = start; index < removed.length; index += 1) {
    const candidate = removed[index] as CardBlock;
    if (candidate.type !== added.type) continue;
    const similarity = measureSimilarity(candidate.text, added.text);
    const isCloseEnough = isCodeBlock(added) || similarity >= PAIRING_SIMILARITY;
    if (isCloseEnough && (best === null || similarity > best.similarity)) best = { index, similarity };
  }
  return best?.index ?? null;
}

function pairChangedBlocks(removed: CardBlock[], added: CardBlock[]): BlockDiffEntry[] {
  const entries: BlockDiffEntry[] = [];
  let nextRemoved = 0;
  for (const block of added) {
    const partner = findBestPartner(removed, nextRemoved, block);
    if (partner === null) {
      entries.push({ kind: 'added', block });
      continue;
    }
    for (const dropped of removed.slice(nextRemoved, partner)) entries.push({ kind: 'removed', block: dropped });
    const before = removed[partner] as CardBlock;
    entries.push({ kind: 'changed', before, block, diff: diffBlockText(before, block) });
    nextRemoved = partner + 1;
  }
  for (const dropped of removed.slice(nextRemoved)) entries.push({ kind: 'removed', block: dropped });
  return entries;
}

function splitRegions(steps: SequenceStep<CardBlock>[]) {
  const regions: { same: number; removed: CardBlock[]; added: CardBlock[] }[] = [];
  for (const step of steps) {
    const last = regions.at(-1);
    const isNewRegion = !last || (step.mark === 'same' && (last.removed.length > 0 || last.added.length > 0));
    const region = isNewRegion ? { same: 0, removed: [], added: [] } : last;
    if (isNewRegion) regions.push(region);
    if (step.mark === 'same') region.same += 1;
    else region[step.mark].push(step.entry);
  }
  return regions;
}

export function diffBlocks(before: CardBlock[], after: CardBlock[]): BlockDiffEntry[] {
  return splitRegions(diffSequence(before, after, isSameBlock)).flatMap((region): BlockDiffEntry[] => [
    ...(region.same > 0 ? [{ kind: 'unchanged' as const, count: region.same }] : []),
    ...pairChangedBlocks(region.removed, region.added)
  ]);
}

export function findFirstChangedIndex(before: CardBlock[], after: CardBlock[]): number | null {
  const steps = diffSequence(before, after, isSameBlock);
  let afterIndex = 0;
  for (const step of steps) {
    if (step.mark !== 'same') return Math.min(afterIndex, Math.max(after.length - 1, 0));
    afterIndex += 1;
  }
  return null;
}
