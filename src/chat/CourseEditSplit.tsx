import { CourseEditUnchanged } from './CourseEditUnchanged';

import type { SplitChange } from '../../convex/edits/types';

interface CourseEditSplitProps {
  change: SplitChange;
}

export const CourseEditSplit = ({ change }: CourseEditSplitProps) => (
  <div className="cedit-diff">
    <p className="cedit-placement">
      Moved out of “{change.oldTitle}” into the new section “{change.newTitle}”, right after it
    </p>
    <CourseEditUnchanged count={change.blocks.length} />
  </div>
);
