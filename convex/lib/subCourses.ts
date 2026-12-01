import { QUOTE_MAX_LENGTH, SUB_COURSE_LINE_PART_TYPE } from './chatParts';
import { normalizeTopic, readGoalProblem, readTopicProblem } from './courseRequests';

import type { CheckedSubCourseStart, SubCourseAnchor, SubCourseLineData, SubCourseStart } from './types';

export const ANCHOR_ID_MAX_LENGTH = 200;

export const NO_COURSE_PROBLEM = 'This chat has no course yet, so it cannot start a sub-course.';

export const MISSING_CHAT_PROBLEM = 'That chat is not here.';

function readAnchorProblem(anchor: SubCourseAnchor): string | null {
  const moduleId = anchor.moduleId.trim();
  if (!moduleId) return 'Pick the module the sub-course starts from.';
  if (moduleId.length > ANCHOR_ID_MAX_LENGTH) return 'That module id is too long.';
  if ((anchor.sectionId?.trim().length ?? 0) > ANCHOR_ID_MAX_LENGTH) return 'That section id is too long.';
  if ((anchor.quote?.trim().length ?? 0) > QUOTE_MAX_LENGTH) {
    return `The quote must be ${QUOTE_MAX_LENGTH} characters or fewer.`;
  }
  return null;
}

function normalizeAnchor(anchor: SubCourseAnchor): SubCourseAnchor {
  const sectionId = anchor.sectionId?.trim();
  const quote = anchor.quote?.trim();
  return {
    moduleId: anchor.moduleId.trim(),
    ...(sectionId ? { sectionId } : {}),
    ...(quote ? { quote } : {})
  };
}

export function checkSubCourseStart(start: SubCourseStart): CheckedSubCourseStart {
  const topic = normalizeTopic(start.topic);
  const topicProblem = readTopicProblem(topic);
  if (topicProblem) return { kind: 'rejected', problem: topicProblem };
  const goal = start.goal?.trim() ?? '';
  const goalProblem = readGoalProblem(goal);
  if (goalProblem) return { kind: 'rejected', problem: goalProblem };
  const anchorProblem = readAnchorProblem(start.anchor);
  if (anchorProblem) return { kind: 'rejected', problem: anchorProblem };
  return { kind: 'accepted', topic, ...(goal ? { goal } : {}), anchor: normalizeAnchor(start.anchor) };
}

export function buildSubCourseLinePart(line: SubCourseLineData) {
  return { type: SUB_COURSE_LINE_PART_TYPE, data: line };
}
