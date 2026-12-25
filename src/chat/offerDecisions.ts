import type { CourseOfferDecision } from '../types';

const DECISION_KEY_PREFIX = 'deeply:course-offer:';

export function readCourseOfferDecision(offerId: string): CourseOfferDecision | null {
  try {
    const stored = window.localStorage.getItem(`${DECISION_KEY_PREFIX}${offerId}`);
    return stored ? (JSON.parse(stored) as CourseOfferDecision) : null;
  } catch {
    return null;
  }
}

export function saveCourseOfferDecision(offerId: string, decision: CourseOfferDecision) {
  try {
    window.localStorage.setItem(`${DECISION_KEY_PREFIX}${offerId}`, JSON.stringify(decision));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
  }
}
