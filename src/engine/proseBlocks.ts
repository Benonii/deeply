import type { ProseBlock } from '../types';

const HEADING_LINE = /^#{1,6}\s+(.*)$/;

const UNORDERED_LINE = /^[-*•]\s+(.*)$/;

const ORDERED_LINE = /^(\d+)[.)]\s+(.*)$/;

const INDENTED_LINE = /^\s{2,}\S/;

const TABLE_LINE = /^\|.*\|$/;

const TABLE_DIVIDER_CELL = /^:?-{3,}:?$/;

function readTableCells(text: string): string[] {
  return text
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim());
}

function addTableLine(blocks: ProseBlock[], text: string) {
  const cells = readTableCells(text);
  const last = blocks.at(-1);
  const isDivider = cells.every((cell) => TABLE_DIVIDER_CELL.test(cell));
  if (last?.kind !== 'table') {
    blocks.push({ kind: 'table', header: null, rows: [cells] });
    return;
  }
  if (isDivider && last.header === null && last.rows.length === 1) {
    last.header = last.rows[0] ?? null;
    last.rows = [];
    return;
  }
  if (!isDivider) last.rows.push(cells);
}

type ListBlock = Extract<ProseBlock, { kind: 'unordered' | 'ordered' }>;

function isListBlock(block: ProseBlock): block is ListBlock {
  return block.kind === 'unordered' || block.kind === 'ordered';
}

function appendToLastEntry(block: ProseBlock, text: string): boolean {
  if (!isListBlock(block)) return false;
  const lastIndex = block.entries.length - 1;
  block.entries[lastIndex] = `${block.entries[lastIndex]} ${text}`;
  return true;
}

function addLine(blocks: ProseBlock[], line: string) {
  const text = line.trim();
  if (TABLE_LINE.test(text)) {
    addTableLine(blocks, text);
    return;
  }
  const last = blocks.at(-1);
  const heading = HEADING_LINE.exec(text);
  if (heading) {
    blocks.push({ kind: 'heading', text: (heading[1] ?? '').replace(/\s*#+$/, '') });
    return;
  }
  const unordered = UNORDERED_LINE.exec(text);
  if (unordered) {
    const entry = unordered[1] ?? '';
    if (last?.kind === 'unordered') last.entries.push(entry);
    else blocks.push({ kind: 'unordered', entries: [entry] });
    return;
  }
  const ordered = ORDERED_LINE.exec(text);
  if (ordered) {
    const entry = ordered[2] ?? '';
    if (last?.kind === 'ordered') last.entries.push(entry);
    else blocks.push({ kind: 'ordered', entries: [entry], start: Number(ordered[1]) });
    return;
  }
  if (last && INDENTED_LINE.test(line) && appendToLastEntry(last, text)) return;
  if (last?.kind === 'paragraph') last.text = `${last.text} ${text}`;
  else blocks.push({ kind: 'paragraph', text });
}

export function readProseBlocks(text: string): ProseBlock[] {
  const blocks: ProseBlock[] = [];
  for (const chunk of text.split(/\n\s*\n/)) {
    const chunkBlocks: ProseBlock[] = [];
    for (const line of chunk.split('\n')) if (line.trim()) addLine(chunkBlocks, line);
    const [first, ...rest] = chunkBlocks;
    const last = blocks.at(-1);
    if (first && last && isListBlock(first) && isListBlock(last) && first.kind === last.kind) {
      last.entries.push(...first.entries);
      blocks.push(...rest);
    } else blocks.push(...chunkBlocks);
  }
  return blocks;
}
