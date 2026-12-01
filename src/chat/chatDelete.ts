import type { ChatCourseKind } from '../../convex/lib/types';
import type { ChatDeleteStep, SubCourseChoiceLabels } from '../types';

const DELETE_WARNINGS: Record<ChatCourseKind | 'none', string> = {
  generated: 'Its course and your progress in it are deleted too. This cannot be undone.',
  builtin: 'Its messages are deleted. The course itself stays, with your progress.',
  none: 'Its messages are deleted. This cannot be undone.'
};

export function readFirstDeleteStep(subCourseCount: number): ChatDeleteStep {
  return subCourseCount > 0 ? { kind: 'choose', subCourseCount } : { kind: 'confirm' };
}

export function readSubCourseChoiceLabels(subCourseCount: number): SubCourseChoiceLabels {
  if (subCourseCount === 1) {
    return {
      question: 'It has a sub-course. Deleting it deletes its course and your progress in it too.',
      deleteLabel: 'Delete its sub-course too',
      keepLabel: 'Keep it as its own chat'
    };
  }
  return {
    question: `It has ${subCourseCount} sub-courses. Deleting them deletes their courses and your progress in them too.`,
    deleteLabel: `Delete its ${subCourseCount} sub-courses too`,
    keepLabel: 'Keep them as their own chats'
  };
}

export function readDeleteWarning(courseKind: ChatCourseKind | null): string {
  return DELETE_WARNINGS[courseKind ?? 'none'];
}
