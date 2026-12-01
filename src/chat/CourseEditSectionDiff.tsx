import { diffWords } from '../../convex/edits/textDiff';
import { CourseEditBlockDiff } from './CourseEditBlockDiff';
import { CourseEditField } from './CourseEditField';
import { CourseEditWords } from './CourseEditWords';

import type { SectionChange } from '../../convex/edits/types';

interface CourseEditSectionDiffProps {
  change: SectionChange;
}

export const CourseEditSectionDiff = ({ change }: CourseEditSectionDiffProps) => (
  <>
    {change.titleBefore !== change.titleAfter && (
      <CourseEditField label="Section title">
        <CourseEditWords pieces={diffWords(change.titleBefore, change.titleAfter)} />
      </CourseEditField>
    )}
    <CourseEditBlockDiff before={change.before} after={change.after} />
  </>
);
