import { CourseEditText } from './CourseEditText';

import type { EditChange } from '../../convex/edits/types';

interface CourseEditChangeProps {
  change: EditChange;
}

export const CourseEditChange = ({ change }: CourseEditChangeProps) => (
  <div className="cedit-change">
    {change.before.length > 0 && <CourseEditText label="Before" text={change.before} isOld />}
    <CourseEditText label={change.before.length > 0 ? 'After' : 'Added'} text={change.after} isOld={false} />
  </div>
);
