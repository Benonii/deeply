import { CourseEditRefusal } from './CourseEditRefusal';
import { CourseEditSaved } from './CourseEditSaved';

import type { ToolCallMessagePartProps } from '@assistant-ui/react';
import type { StoredCourseEditOutcome } from '../../convex/edits/types';

export const CourseEditToolCard = ({ result, status }: ToolCallMessagePartProps<unknown, StoredCourseEditOutcome>) => {
  if (!result) return status.type === 'running' ? <p className="chat-tool-note">Checking the edit…</p> : null;
  if (result.kind === 'refused') return <CourseEditRefusal notes={result.notes} />;
  return <CourseEditSaved outcome={result} />;
};
