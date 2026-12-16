import { writeCodeFence } from '../../convex/lib/fencedCode';
import { writeCalloutMarkdown, writeInlineMarkdown, writeKeyTermsMarkdown } from '../../convex/lib/blockMarkdown';
import { writeListMarkdown } from '../../convex/lib/blockMarkdown';

import type { Block } from '../../convex/lib/courseSchema';

function writeBlock(block: Block): string[] {
  switch (block.type) {
    case 'p':
      return [writeInlineMarkdown(block.text)];
    case 'h3':
      return [`### ${writeInlineMarkdown(block.text)}`];
    case 'list':
      return [writeListMarkdown(block.items, block.ordered)];
    case 'callout':
      return [writeCalloutMarkdown(block)];
    case 'keyterms':
      return [writeKeyTermsMarkdown(block.terms)];
    case 'compare':
      return [
        block.rows
          .map(
            (row) =>
              `- ${row.map((cell, index) => `${block.head[index] ?? ''}: ${writeInlineMarkdown(cell)}`).join('; ')}`
          )
          .join('\n')
      ];
    case 'code':
      return [
        writeCodeFence(block.lang, block.code, block.runnable),
        ...(block.note ? [writeInlineMarkdown(block.note)] : [])
      ];
    case 'flow':
      return [
        `### ${writeInlineMarkdown(block.title)}`,
        writeListMarkdown(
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
