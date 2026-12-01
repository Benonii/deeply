import type { ModulePack } from './courseSchema';

const MOVABLE_BLOCK_TYPES = new Set(['check', 'explainback']);

interface PlacedSubject {
  path: string;
  blockText: string;
}

function listSubjects(pack: ModulePack): PlacedSubject[] {
  return pack.sections.flatMap((section) =>
    section.blocks.flatMap((block, index) =>
      MOVABLE_BLOCK_TYPES.has(block.type)
        ? [{ path: `${pack.id}/${section.id}/${index}`, blockText: JSON.stringify(block) }]
        : []
    )
  );
}

export function listBlockMoves(before: ModulePack, after: ModulePack): Map<string, string> {
  const afterSubjects = listSubjects(after);
  const pathsAfter = new Set(afterSubjects.map((subject) => subject.path));
  const unclaimed = [...afterSubjects];
  const moves = new Map<string, string>();
  for (const subject of listSubjects(before)) {
    const targetIndex = unclaimed.findIndex((candidate) => candidate.blockText === subject.blockText);
    if (targetIndex === -1) continue;
    const [target] = unclaimed.splice(targetIndex, 1);
    if (target.path !== subject.path && !pathsAfter.has(subject.path)) moves.set(subject.path, target.path);
  }
  return moves;
}

export function readMovedSubjectId(moves: Map<string, string>, subjectId: string): string | null {
  const separator = subjectId.indexOf(':');
  const prefix = separator === -1 ? '' : subjectId.slice(0, separator + 1);
  const moved = moves.get(subjectId.slice(prefix.length));
  return moved === undefined ? null : `${prefix}${moved}`;
}
