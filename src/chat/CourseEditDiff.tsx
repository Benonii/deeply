import { CourseEditCodeSample } from './CourseEditCodeSample';
import { CourseEditExample } from './CourseEditExample';
import { CourseEditQuiz } from './CourseEditQuiz';
import { CourseEditSectionDiff } from './CourseEditSectionDiff';
import { CourseEditSplit } from './CourseEditSplit';
import { CourseEditTerm } from './CourseEditTerm';

import type { EditChange } from '../../convex/edits/types';

interface CourseEditDiffProps {
  change: EditChange;
}

export const CourseEditDiff = ({ change }: CourseEditDiffProps) => {
  if (change.kind === 'section') return <CourseEditSectionDiff change={change} />;
  if (change.kind === 'split') return <CourseEditSplit change={change} />;
  if (change.kind === 'example') return <CourseEditExample change={change} />;
  if (change.kind === 'code') return <CourseEditCodeSample change={change} />;
  if (change.kind === 'quiz') return <CourseEditQuiz change={change} />;
  return <CourseEditTerm change={change} />;
};
