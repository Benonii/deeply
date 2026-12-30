import { diffBlocks } from './blockDiff';
import { countLineChanges, diffSequence } from './textDiff';

import type { BlockDiffEntry, CardBlock, CardBlockType, ChangeCounts, CodeSampleChange } from './types';
import type { EditChange, ExampleChange, QuizQuestionChange, SectionChange } from './types';

const REPLACED_CODE_SHARE = 1 / 3;

const BLOCK_NAMES: Record<CardBlockType, [string, string]> = {
  p: ['paragraph', 'paragraphs'],
  h3: ['heading', 'headings'],
  list: ['list', 'lists'],
  callout: ['callout', 'callouts'],
  keyterms: ['key terms list', 'key terms lists'],
  compare: ['comparison table', 'comparison tables'],
  code: ['code sample', 'code samples'],
  check: ['quiz question', 'quiz questions'],
  explainback: ['explain-back', 'explain-backs'],
  video: ['video', 'videos'],
  article: ['article', 'articles'],
  flow: ['diagram', 'diagrams']
};

export function nameBlock(type: CardBlockType): string {
  return BLOCK_NAMES[type][0];
}

function countNoun(count: number, [one, many]: [string, string]): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function joinWithAnd(parts: string[]): string {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

function capitalize(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

function joinPhrases(phrases: string[], fallback: string): string {
  const kept = phrases.filter((phrase) => phrase.length > 0);
  return kept.length === 0 ? fallback : capitalize(kept.join(', '));
}

function describeBlockCounts(verb: string, blocks: CardBlock[]): string {
  if (blocks.length === 0) return '';
  const counts = new Map<CardBlockType, number>();
  for (const block of blocks) counts.set(block.type, (counts.get(block.type) ?? 0) + 1);
  return `${verb} ${joinWithAnd([...counts].map(([type, count]) => countNoun(count, BLOCK_NAMES[type])))}`;
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

export function countSentenceChanges(before: string, after: string): ChangeCounts {
  const counts = { added: 0, removed: 0, changed: 0 };
  let region = { added: 0, removed: 0 };
  const closeRegion = () => {
    const changed = Math.min(region.added, region.removed);
    counts.changed += changed;
    counts.added += region.added - changed;
    counts.removed += region.removed - changed;
    region = { added: 0, removed: 0 };
  };
  for (const step of diffSequence(splitSentences(before), splitSentences(after))) {
    if (step.mark === 'same') closeRegion();
    else region[step.mark] += 1;
  }
  closeRegion();
  return counts;
}

function describeCodeLines(before: string, after: string, sample: string): string {
  const lines = countLineChanges(before, after);
  if (lines.added === 0 && lines.removed === 0) return '';
  const longest = Math.max(lines.same + lines.added, lines.same + lines.removed);
  if (lines.same < longest * REPLACED_CODE_SHARE) return `replaced ${sample}`;
  if (lines.removed === 0) return `added ${countNoun(lines.added, ['line', 'lines'])} to ${sample}`;
  if (lines.added === 0) return `removed ${countNoun(lines.removed, ['line', 'lines'])} from ${sample}`;
  return `changed ${countNoun(Math.max(lines.added, lines.removed), ['line', 'lines'])} of ${sample}`;
}

function describeChangedBlocks(entries: BlockDiffEntry[]): string[] {
  const sentences = { added: 0, removed: 0, changed: 0 };
  const codePhrases: string[] = [];
  const changedEntries = entries.flatMap((entry) => (entry.kind === 'changed' ? [entry] : []));
  const changedCodeCount = changedEntries.filter((entry) => entry.diff.kind === 'lines').length;
  for (const entry of entries) {
    if (entry.kind !== 'changed') continue;
    const before = entry.before.text;
    if (entry.diff.kind === 'lines') {
      codePhrases.push(
        describeCodeLines(before, entry.block.text, changedCodeCount === 1 ? 'the code sample' : 'a code sample')
      );
      continue;
    }
    const counts = countSentenceChanges(before, entry.block.text);
    sentences.added += counts.added;
    sentences.removed += counts.removed;
    sentences.changed += counts.changed;
  }
  return [
    sentences.changed > 0 ? `changed ${countNoun(sentences.changed, ['sentence', 'sentences'])}` : '',
    sentences.added > 0 ? `added ${countNoun(sentences.added, ['sentence', 'sentences'])}` : '',
    sentences.removed > 0 ? `removed ${countNoun(sentences.removed, ['sentence', 'sentences'])}` : '',
    ...codePhrases
  ];
}

export function summarizeSectionChange(change: Pick<SectionChange, 'titleBefore' | 'titleAfter' | 'before' | 'after'>) {
  const entries = diffBlocks(change.before, change.after);
  const added = entries.flatMap((entry) => (entry.kind === 'added' ? [entry.block] : []));
  const removed = entries.flatMap((entry) => (entry.kind === 'removed' ? [entry.block] : []));
  return joinPhrases(
    [
      change.titleBefore === change.titleAfter ? '' : 'renamed the section',
      describeBlockCounts('added', added),
      ...describeChangedBlocks(entries),
      describeBlockCounts('removed', removed)
    ],
    'Changed the section'
  );
}

function summarizeExample(change: ExampleChange): string {
  return joinPhrases([describeBlockCounts('added', change.blocks)], 'Added an example');
}

function summarizeCodeSample({ before, after }: CodeSampleChange): string {
  return joinPhrases(
    [
      describeCodeLines(before.code, after.code, 'the code sample'),
      before.expectedOutput === after.expectedOutput ? '' : 'updated the printed output',
      before.note === after.note ? '' : 'updated the note'
    ],
    'Changed the code sample'
  );
}

function summarizeQuizQuestion({ before, after }: QuizQuestionChange): string {
  const fields = [
    before.question === after.question ? '' : 'the question',
    before.options.join('\n') === after.options.join('\n') ? '' : 'the options',
    before.answer === after.answer ? '' : 'the right answer',
    before.explanation === after.explanation ? '' : 'the explanation'
  ].filter((field) => field.length > 0);
  return fields.length === 0 ? 'Changed the quiz question' : `Changed ${joinWithAnd(fields)}`;
}

export function summarizeChange(change: EditChange): string {
  if (change.kind === 'section') return summarizeSectionChange(change);
  if (change.kind === 'split') return `${capitalize(describeBlockCounts('moved', change.blocks))} into a new section`;
  if (change.kind === 'example') return summarizeExample(change);
  if (change.kind === 'code') return summarizeCodeSample(change);
  if (change.kind === 'quiz') return summarizeQuizQuestion(change);
  return `Added “${change.term}” to the glossary and marked its first use`;
}
