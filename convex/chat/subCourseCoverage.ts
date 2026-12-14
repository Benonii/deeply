import { quizTransferThresholds } from '../checks/quizTransfer/thresholds';
import { listPageHits } from '../courseSearch/pageSearch';
import { searchCourseRows } from '../courseSearch/search';
import { listQueryWords } from './courseTools';

import type { CoursePageHit } from '../courseSearch/types';
import type { SubCourseCoverage } from '../lib/types';
import type { SubCourseCoverageSource } from './types';

const COMMON_WORDS = new Set(quizTransferThresholds.commonWords);

export function listTopicWords(topic: string): string[] {
  return listQueryWords(topic).filter((word) => !COMMON_WORDS.has(word));
}

function readCoverage(hit: CoursePageHit, topicWords: string[]): SubCourseCoverage | null {
  const { courseTitle, moduleNumber, moduleTitle } = hit;
  if (hit.kind !== 'section' || moduleNumber === undefined || !moduleTitle || !courseTitle) return null;
  const text = `${courseTitle} ${moduleTitle} ${hit.title} ${hit.snippet}`.toLowerCase();
  if (!topicWords.every((word) => text.includes(word))) return null;
  return { courseId: hit.courseId, courseTitle, moduleNumber, moduleTitle, link: hit.link };
}

export function findCoveringCourse(hits: CoursePageHit[], topicWords: string[]): SubCourseCoverage | null {
  for (const hit of hits) {
    const coverage = readCoverage(hit, topicWords);
    if (coverage) return coverage;
  }
  return null;
}

export async function readSubCourseCoverage(
  { actionContext, userId, learnerCourseId }: SubCourseCoverageSource,
  topic: string
): Promise<SubCourseCoverage | null> {
  const topicWords = listTopicWords(topic);
  if (topicWords.length === 0) return null;
  const hits = await searchCourseRows(actionContext, {
    ownerId: userId,
    query: topic,
    ...(learnerCourseId ? { excludeCourseId: learnerCourseId } : {})
  });
  return findCoveringCourse(listPageHits(hits), topicWords);
}
