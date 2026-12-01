import type { ChatDeleteStep, SubCourseChoiceLabels } from '../types';

export function readFirstDeleteStep(subCourseCount: number): ChatDeleteStep {
  return subCourseCount > 0 ? { kind: 'choose', subCourseCount } : { kind: 'confirm' };
}

export function readSubCourseChoiceLabels(subCourseCount: number): SubCourseChoiceLabels {
  if (subCourseCount === 1) {
    return {
      question: 'It has a sub-course. What should happen to it?',
      deleteLabel: 'Delete its sub-course too',
      keepLabel: 'Keep it as its own chat'
    };
  }
  return {
    question: `It has ${subCourseCount} sub-courses. What should happen to them?`,
    deleteLabel: `Delete its ${subCourseCount} sub-courses too`,
    keepLabel: 'Keep them as their own chats'
  };
}
