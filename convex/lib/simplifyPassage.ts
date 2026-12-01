import { readMarkdownSegments } from './fencedCode';

import type { CodeSegment, MarkdownSegment } from './types';

const isCodeSegment = (segment: MarkdownSegment): segment is CodeSegment => segment.kind === 'code';

export function normalizePassage(text: string): string {
  return text
    .split('\n')
    .map((line) => line.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function measureCollapsedLength(text: string): number {
  return text.replace(/\s+/g, ' ').trim().length;
}

export function restoreCodeBlocks(source: string, rewritten: string): string {
  const originalBlocks = readMarkdownSegments(source).filter(isCodeSegment);
  const rewrittenSegments = readMarkdownSegments(rewritten);
  if (rewrittenSegments.filter(isCodeSegment).length !== originalBlocks.length) return rewritten;
  let codeIndex = 0;
  return rewrittenSegments
    .map((segment) => {
      if (segment.kind === 'prose') return segment.text;
      const original = originalBlocks[codeIndex];
      codeIndex += 1;
      return original?.fence ?? segment.fence;
    })
    .join('');
}
