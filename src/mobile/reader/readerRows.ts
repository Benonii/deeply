import type { Block, ModulePack } from '../../../convex/lib/courseSchema';

export type ReaderRow =
  | { kind: 'title'; key: string; title: string }
  | { kind: 'block'; key: string; block: Block; blockPath: string };

export function listReaderRows(pack: ModulePack): ReaderRow[] {
  return pack.sections.flatMap((section): ReaderRow[] => [
    { kind: 'title', key: section.id, title: section.title },
    ...section.blocks.map((block, index): ReaderRow => {
      const blockPath = `${pack.id}/${section.id}/${index}`;
      return { kind: 'block', key: blockPath, block, blockPath };
    })
  ]);
}
