import { useMemo } from 'react';

import { diffBlocks } from '../../convex/edits/blockDiff';
import { nameBlock } from '../../convex/edits/changeSummary';
import { CourseEditBlock } from './CourseEditBlock';
import { CourseEditLines } from './CourseEditLines';
import { CourseEditUnchanged } from './CourseEditUnchanged';
import { CourseEditWords } from './CourseEditWords';

import type { CardBlock } from '../../convex/edits/types';

interface CourseEditBlockDiffProps {
  before: CardBlock[];
  after: CardBlock[];
}

export const CourseEditBlockDiff = ({ before, after }: CourseEditBlockDiffProps) => {
  const entries = useMemo(() => diffBlocks(before, after), [before, after]);
  return (
    <div className="cedit-diff">
      {entries.map((entry, index) => {
        const key = `${index}-${entry.kind}`;
        if (entry.kind === 'unchanged') return <CourseEditUnchanged key={key} count={entry.count} />;
        if (entry.kind !== 'changed') return <CourseEditBlock key={key} block={entry.block} mark={entry.kind} />;
        const label = `Changed ${nameBlock(entry.block.type)}`;
        return (
          <section key={key} className="cedit-block is-changed" aria-label={label}>
            {entry.block.type !== 'p' && <span className="cedit-label">{label}</span>}
            {entry.diff.kind === 'lines' ? (
              <CourseEditLines lines={entry.diff.lines} />
            ) : (
              <CourseEditWords pieces={entry.diff.pieces} />
            )}
          </section>
        );
      })}
    </div>
  );
};
