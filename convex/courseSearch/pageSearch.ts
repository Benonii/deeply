import type { CoursePageHit, CourseRowHit } from './types';

export const PAGE_SEARCH_MIN_LENGTH = 2;

export const PAGE_SEARCH_MAX_LENGTH = 200;

export function isLinkedHit(hit: CourseRowHit): hit is CoursePageHit {
  return hit.link !== undefined;
}

export function listPageHits(hits: CourseRowHit[]): CoursePageHit[] {
  return hits.filter(isLinkedHit).filter((hit) => hit.kind !== 'course');
}
