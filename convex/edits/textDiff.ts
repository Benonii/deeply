import type { CodeLine, DiffMark, SequenceStep, WordPiece, WordRun } from './types';

const MAXIMUM_TABLE_CELLS = 4_000_000;

const CONTEXT_WORDS = 8;

const CONTEXT_LINES = 2;

const WORD_TOKEN = /\s+|[\p{L}\p{N}_'’]+|[^\s\p{L}\p{N}_'’]/gu;

function countSharedPrefix<Entry>(before: Entry[], after: Entry[], isSame: (left: Entry, right: Entry) => boolean) {
  let count = 0;
  while (count < before.length && count < after.length && isSame(before[count] as Entry, after[count] as Entry))
    count += 1;
  return count;
}

function countSharedSuffix<Entry>(
  before: Entry[],
  after: Entry[],
  prefix: number,
  isSame: (left: Entry, right: Entry) => boolean
) {
  let count = 0;
  while (
    count < before.length - prefix &&
    count < after.length - prefix &&
    isSame(before[before.length - 1 - count] as Entry, after[after.length - 1 - count] as Entry)
  )
    count += 1;
  return count;
}

function buildCommonLengths<Entry>(before: Entry[], after: Entry[], isSame: (left: Entry, right: Entry) => boolean) {
  const width = after.length + 1;
  const lengths = new Uint32Array((before.length + 1) * width);
  for (let beforeIndex = before.length - 1; beforeIndex >= 0; beforeIndex -= 1)
    for (let afterIndex = after.length - 1; afterIndex >= 0; afterIndex -= 1) {
      const cell = beforeIndex * width + afterIndex;
      lengths[cell] = isSame(before[beforeIndex] as Entry, after[afterIndex] as Entry)
        ? (lengths[cell + width + 1] as number) + 1
        : Math.max(lengths[cell + width] as number, lengths[cell + 1] as number);
    }
  return lengths;
}

function walkCommonLengths<Entry>(
  before: Entry[],
  after: Entry[],
  isSame: (left: Entry, right: Entry) => boolean
): SequenceStep<Entry>[] {
  if (before.length * after.length > MAXIMUM_TABLE_CELLS)
    return [...markAll(before, 'removed'), ...markAll(after, 'added')];
  const lengths = buildCommonLengths(before, after, isSame);
  const width = after.length + 1;
  const steps: SequenceStep<Entry>[] = [];
  let beforeIndex = 0;
  let afterIndex = 0;
  while (beforeIndex < before.length && afterIndex < after.length) {
    const cell = beforeIndex * width + afterIndex;
    if (isSame(before[beforeIndex] as Entry, after[afterIndex] as Entry)) {
      steps.push({ mark: 'same', entry: after[afterIndex] as Entry });
      beforeIndex += 1;
      afterIndex += 1;
    } else if ((lengths[cell + width] as number) >= (lengths[cell + 1] as number)) {
      steps.push({ mark: 'removed', entry: before[beforeIndex] as Entry });
      beforeIndex += 1;
    } else {
      steps.push({ mark: 'added', entry: after[afterIndex] as Entry });
      afterIndex += 1;
    }
  }
  return [...steps, ...markAll(before.slice(beforeIndex), 'removed'), ...markAll(after.slice(afterIndex), 'added')];
}

function markAll<Entry>(entries: Entry[], mark: DiffMark): SequenceStep<Entry>[] {
  return entries.map((entry) => ({ mark, entry }));
}

export function diffSequence<Entry>(
  before: Entry[],
  after: Entry[],
  isSame: (left: Entry, right: Entry) => boolean = Object.is
): SequenceStep<Entry>[] {
  const prefix = countSharedPrefix(before, after, isSame);
  const suffix = countSharedSuffix(before, after, prefix, isSame);
  const middle = walkCommonLengths(
    before.slice(prefix, before.length - suffix),
    after.slice(prefix, after.length - suffix),
    isSame
  );
  return [
    ...markAll(after.slice(0, prefix), 'same'),
    ...middle,
    ...markAll(after.slice(after.length - suffix), 'same')
  ];
}

export function splitWordTokens(text: string): string[] {
  return text.match(WORD_TOKEN) ?? [];
}

function groupRuns(steps: SequenceStep<string>[]): WordRun[] {
  const runs: WordRun[] = [];
  for (const step of steps) {
    const last = runs.at(-1);
    if (step.mark === 'same') {
      if (last?.mark === 'same') last.text = `${last.text}${step.entry}`;
      else runs.push({ mark: 'same', text: step.entry });
      continue;
    }
    const change = last?.mark === 'change' ? last : { mark: 'change' as const, removed: '', added: '' };
    if (change !== last) runs.push(change);
    if (step.mark === 'removed') change.removed = `${change.removed}${step.entry}`;
    else change.added = `${change.added}${step.entry}`;
  }
  return runs;
}

function measureChange(run: WordRun | undefined): number {
  return run?.mark === 'change' ? Math.max(run.removed.length, run.added.length) : 0;
}

function absorbShortSameRuns(runs: WordRun[]): WordRun[] {
  const absorbed: WordRun[] = [];
  for (const [index, run] of runs.entries()) {
    const previous = absorbed.at(-1);
    const next = runs[index + 1];
    const isShortGap =
      run.mark === 'same' &&
      previous?.mark === 'change' &&
      next?.mark === 'change' &&
      (run.text.trim().length === 0 || run.text.length <= Math.min(measureChange(previous), measureChange(next)) / 2);
    if (run.mark === 'same' && !isShortGap) {
      absorbed.push(run);
      continue;
    }
    const text = run.mark === 'same' ? { removed: run.text, added: run.text } : run;
    if (previous?.mark === 'change') {
      previous.removed = `${previous.removed}${text.removed}`;
      previous.added = `${previous.added}${text.added}`;
    } else absorbed.push({ mark: 'change', removed: text.removed, added: text.added });
  }
  return absorbed;
}

function splitWordChunks(text: string): string[] {
  return text.split(/(?<=\s)(?=\S)/);
}

function trimContext(text: string, keepsStart: boolean, keepsEnd: boolean): WordPiece[] {
  const chunks = splitWordChunks(text);
  const kept = (keepsStart ? CONTEXT_WORDS : 0) + (keepsEnd ? CONTEXT_WORDS : 0);
  if (chunks.length <= kept + 2) return [{ mark: 'same', text }];
  const head = keepsStart ? chunks.slice(0, CONTEXT_WORDS).join('') : '';
  const tail = keepsEnd ? chunks.slice(-CONTEXT_WORDS).join('') : '';
  return [
    ...(head ? [{ mark: 'same' as const, text: head }] : []),
    { mark: 'skip' as const },
    ...(tail ? [{ mark: 'same' as const, text: tail }] : [])
  ];
}

export function toWordPieces(runs: WordRun[]): WordPiece[] {
  return runs.flatMap((run, index): WordPiece[] => {
    if (run.mark === 'change')
      return [
        ...(run.removed ? [{ mark: 'removed' as const, text: run.removed }] : []),
        ...(run.added ? [{ mark: 'added' as const, text: run.added }] : [])
      ];
    if (runs.length === 1) return [{ mark: 'same', text: run.text }];
    return trimContext(run.text, index > 0, index < runs.length - 1);
  });
}

export function buildWordRuns(before: string, after: string): WordRun[] {
  return absorbShortSameRuns(groupRuns(diffSequence(splitWordTokens(before), splitWordTokens(after))));
}

export function diffWords(before: string, after: string): WordPiece[] {
  return toWordPieces(buildWordRuns(before, after));
}

function listWords(text: string): Set<string> {
  return new Set(splitWordTokens(text.toLowerCase()).filter((token) => /[\p{L}\p{N}]/u.test(token)));
}

export function measureSimilarity(before: string, after: string): number {
  const beforeWords = listWords(before);
  const afterWords = listWords(after);
  if (beforeWords.size === 0 && afterWords.size === 0) return 1;
  const shared = [...beforeWords].filter((word) => afterWords.has(word)).length;
  return (2 * shared) / (beforeWords.size + afterWords.size);
}

function markVisibleLines(steps: SequenceStep<string>[]): boolean[] {
  const isNearChange = (index: number) =>
    steps.slice(Math.max(0, index - CONTEXT_LINES), index + CONTEXT_LINES + 1).some((step) => step.mark !== 'same');
  const isVisible = steps.map((_step, index) => isNearChange(index));
  return isVisible.map(
    (visible, index) => visible || (isVisible[index - 1] !== false && isVisible[index + 1] !== false)
  );
}

export function diffLines(before: string, after: string): CodeLine[] {
  const steps = diffSequence(before.split('\n'), after.split('\n'));
  const isVisible = markVisibleLines(steps);
  const lines: CodeLine[] = [];
  for (const [index, step] of steps.entries()) {
    const last = lines.at(-1);
    if (isVisible[index]) lines.push({ mark: step.mark, text: step.entry });
    else if (last?.mark === 'skip') last.count += 1;
    else lines.push({ mark: 'skip', count: 1 });
  }
  return lines;
}

export function countLineChanges(before: string, after: string) {
  const steps = diffSequence(before.split('\n'), after.split('\n'));
  return {
    same: steps.filter((step) => step.mark === 'same').length,
    added: steps.filter((step) => step.mark === 'added').length,
    removed: steps.filter((step) => step.mark === 'removed').length
  };
}
