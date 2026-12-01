import { CourseEditBlock } from './CourseEditBlock';

import type { ExampleChange } from '../../convex/edits/types';

interface CourseEditExampleProps {
  change: ExampleChange;
}

const readPlacement = ({ previousText, sectionTitle }: ExampleChange): string | null => {
  if (previousText) return `Inserted after “${previousText}”`;
  return sectionTitle ? `Inserted at the top of “${sectionTitle}”` : null;
};

export const CourseEditExample = ({ change }: CourseEditExampleProps) => {
  const placement = readPlacement(change);
  return (
    <div className="cedit-diff">
      {placement && <p className="cedit-placement">{placement}</p>}
      {change.blocks.map((block) => (
        <CourseEditBlock key={`${block.type}:${block.text}`} block={block} mark="added" />
      ))}
    </div>
  );
};
