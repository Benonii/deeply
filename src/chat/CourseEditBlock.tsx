import { nameBlock } from '../../convex/edits/changeSummary';
import { CourseEditLines } from './CourseEditLines';

import type { CardBlock } from '../../convex/edits/types';

interface CourseEditBlockProps {
  block: CardBlock;
  mark: 'added' | 'removed';
}

export const CourseEditBlock = ({ block, mark }: CourseEditBlockProps) => {
  const label = `${mark === 'added' ? 'New' : 'Removed'} ${nameBlock(block.type)}`;
  return (
    <section className={`cedit-block is-${mark}`} aria-label={label}>
      <span className="cedit-label">{label}</span>
      {block.type === 'code' ? (
        <CourseEditLines lines={block.text.split('\n').map((text) => ({ mark, text }))} />
      ) : (
        <p className="cedit-prose">{block.text}</p>
      )}
    </section>
  );
};
