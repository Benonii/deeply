import { writeCodeFence } from '../../convex/lib/fencedCode';
import { readInlineTokens } from './inlineTokens';

import type { Block } from '../../convex/lib/courseSchema';
import type { InlineToken } from '../types';

const CALLOUT_LABELS: Record<Extract<Block, { type: 'callout' }>['kind'], string> = {
  insight: 'Key insight',
  warn: 'Gotcha',
  deep: 'Under the hood',
  analogy: 'Mental model',
  rule: 'Rule of thumb'
};

function writeInlineToken(token: InlineToken): string {
  switch (token.kind) {
    case 'code':
      return `\`${token.text}\``;
    case 'bold':
      return `**${token.text}**`;
    case 'emphasis':
      return `*${token.text}*`;
    case 'link':
      return `[${token.text}](${token.href})`;
    case 'citation':
      return '';
    default:
      return token.text;
  }
}

function writeInline(text: string): string {
  return readInlineTokens(text).map(writeInlineToken).join('').trim();
}

function writeList(listEntries: string[], isOrdered = false): string {
  return listEntries
    .map((listEntry, index) => `${isOrdered ? `${index + 1}.` : '-'} ${writeInline(listEntry)}`)
    .join('\n');
}

function writeBlock(block: Block): string[] {
  switch (block.type) {
    case 'p':
      return [writeInline(block.text)];
    case 'h3':
      return [`### ${writeInline(block.text)}`];
    case 'list':
      return [writeList(block.items, block.ordered)];
    case 'callout': {
      const label = block.title
        ? `${CALLOUT_LABELS[block.kind]}: ${writeInline(block.title)}.`
        : `${CALLOUT_LABELS[block.kind]}:`;
      return [`**${label}** ${writeInline(block.text)}`];
    }
    case 'keyterms':
      return [block.terms.map((term) => `- **${term.term}**: ${writeInline(term.def)}`).join('\n')];
    case 'compare':
      return [
        block.rows
          .map((row) => `- ${row.map((cell, index) => `${block.head[index] ?? ''}: ${writeInline(cell)}`).join('; ')}`)
          .join('\n')
      ];
    case 'code':
      return [writeCodeFence(block.lang, block.code, block.runnable), ...(block.note ? [writeInline(block.note)] : [])];
    case 'flow':
      return [
        `### ${writeInline(block.title)}`,
        writeList(
          block.steps.map((step) => `${step.title}: ${step.text}`),
          true
        )
      ];
    default:
      return [];
  }
}

export function writeSectionMarkdown(blocks: Block[]): string {
  return blocks.flatMap(writeBlock).join('\n\n');
}
