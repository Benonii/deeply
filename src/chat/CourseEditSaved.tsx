import { CourseEditChange } from './CourseEditChange';
import { CourseEditUndo } from './CourseEditUndo';

import type { CourseEditOutcome } from '../../convex/edits/types';

interface CourseEditSavedProps {
  outcome: Extract<CourseEditOutcome, { kind: 'saved' }>;
}

export const CourseEditSaved = ({ outcome }: CourseEditSavedProps) => (
  <article className="lcard cedit" aria-label="Course edit saved">
    <span className="lcard-kicker">Course edited · {outcome.change.where}</span>
    <p className="cedit-reason">{outcome.reason}</p>
    <CourseEditChange change={outcome.change} />
    <CourseEditUndo editId={outcome.editId} />
  </article>
);
