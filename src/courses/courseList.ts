import { readChatRowProgress } from '../chat/chatRows';
import { groupSubCourses, listTopLevelRows } from '../chat/chatTree';
import { readModulesWritingProgress, readStatusLabel } from '../chat/labels';

import type { ChatListRow } from '../../convex/lib/types';
import type { CoursePageHit } from '../../convex/courseSearch/types';
import type { CourseEntry, CourseFilter, CourseOption } from '../types';
import type { CourseSort, ShownCourseEntry, SnippetPart } from '../types';

export const COURSE_FILTERS: CourseOption<CourseFilter>[] = [
  { key: 'all', label: 'All' },
  { key: 'started', label: 'In progress' },
  { key: 'fresh', label: 'Not started' },
  { key: 'finished', label: 'Finished' }
];

export const COURSE_SORTS: CourseOption<CourseSort>[] = [
  { key: 'opened', label: 'Last opened' },
  { key: 'progress', label: 'Progress' },
  { key: 'name', label: 'Name' }
];

function isCourseRow(row: ChatListRow): boolean {
  return row.course !== null;
}

export function listCourseEntries(rows: ChatListRow[]): CourseEntry[] {
  const courseRows = rows.filter(isCourseRow);
  const subCoursesByParent = groupSubCourses(courseRows);
  return listTopLevelRows(courseRows, subCoursesByParent).map((row) => ({
    row,
    subCourses: subCoursesByParent.get(String(row.id)) ?? []
  }));
}

export function readCoursePercent(row: ChatListRow): number | null {
  if (row.course?.status.kind !== 'ready') return null;
  return readChatRowProgress(row.course).percent ?? 0;
}

export function readCourseGroup(row: ChatListRow): Exclude<CourseFilter, 'all'> {
  const percent = readCoursePercent(row);
  if (percent === 100) return 'finished';
  if (percent === 0) return 'fresh';
  return 'started';
}

function readLatestUpdate(entry: CourseEntry): number {
  return Math.max(entry.row.updatedAt, ...entry.subCourses.map((subCourse) => subCourse.updatedAt));
}

function compareEntries(first: CourseEntry, second: CourseEntry, sort: CourseSort): number {
  if (sort === 'name') return first.row.title.localeCompare(second.row.title);
  if (sort === 'progress') return (readCoursePercent(second.row) ?? -1) - (readCoursePercent(first.row) ?? -1);
  return readLatestUpdate(second) - readLatestUpdate(first);
}

export function sortCourseEntries(entries: CourseEntry[], sort: CourseSort): CourseEntry[] {
  return [...entries].sort((first, second) => compareEntries(first, second, sort));
}

export function normalizeSearch(searchText: string): string {
  return searchText.trim().toLowerCase();
}

function matchesSearch(row: ChatListRow, normalizedSearch: string): boolean {
  return row.title.toLowerCase().includes(normalizedSearch);
}

export function searchCourseEntries(entries: CourseEntry[], searchText: string): ShownCourseEntry[] {
  const normalizedSearch = normalizeSearch(searchText);
  if (!normalizedSearch) {
    return entries.map((entry) => ({ ...entry, visibleSubCourses: entry.subCourses, hasSubCourseMatch: false }));
  }
  return entries.flatMap((entry) => {
    const matchingSubCourses = entry.subCourses.filter((subCourse) => matchesSearch(subCourse, normalizedSearch));
    const isMatch = matchesSearch(entry.row, normalizedSearch);
    if (!isMatch && matchingSubCourses.length === 0) return [];
    return [
      {
        ...entry,
        visibleSubCourses: isMatch ? entry.subCourses : matchingSubCourses,
        hasSubCourseMatch: matchingSubCourses.length > 0
      }
    ];
  });
}

export function filterCourseEntries<Entry extends CourseEntry>(entries: Entry[], filter: CourseFilter): Entry[] {
  if (filter === 'all') return entries;
  return entries.filter((entry) => readCourseGroup(entry.row) === filter);
}

export function readCourseSubtitle(row: ChatListRow, subCourseCount: number): string {
  const course = row.course;
  if (course?.status.kind === 'failed') {
    return course.status.reason ? `Build failed: ${course.status.reason}` : 'Build failed';
  }
  if (course?.status.kind === 'building') {
    const modulesWriting = readModulesWritingProgress(course.status.stage, course.modules);
    const stageLabel = readStatusLabel(course.status);
    return modulesWriting ? `${stageLabel}, ${modulesWriting.ready} of ${modulesWriting.total} modules` : stageLabel;
  }
  const moduleCount = course?.modules?.total ?? 0;
  const parts = [`${moduleCount} module${moduleCount === 1 ? '' : 's'}`];
  if (subCourseCount > 0) parts.push(`${subCourseCount} sub-course${subCourseCount === 1 ? '' : 's'}`);
  return parts.join(', ');
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const LONG_AGO_DAYS = 30;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function countAgo(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'} ago`;
}

export function formatUpdatedTime(updatedAt: number, now: number): string {
  const elapsed = Math.max(0, now - updatedAt);
  const minutes = Math.round(elapsed / MINUTE_MS);
  if (minutes === 0) return 'this minute';
  if (minutes < 60) return countAgo(minutes, 'minute');
  const hours = Math.round(elapsed / HOUR_MS);
  if (hours < 24) return countAgo(hours, 'hour');
  const days = Math.round(elapsed / DAY_MS);
  if (days === 1) return 'yesterday';
  if (days < LONG_AGO_DAYS) return countAgo(days, 'day');
  const updatedDate = new Date(updatedAt);
  return `${MONTHS[updatedDate.getMonth()]} ${updatedDate.getDate()}`;
}

function escapeForPattern(word: string): string {
  return word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function readCourseSort(sortKey: string): CourseSort {
  return COURSE_SORTS.find((option) => option.key === sortKey)?.key ?? 'opened';
}

export function splitSnippet(snippet: string, searchText: string): SnippetPart[] {
  const words = normalizeSearch(searchText)
    .split(/\s+/)
    .filter((word) => word.length > 1)
    .map(escapeForPattern);
  if (words.length === 0) return [{ text: snippet, isMatch: false }];
  const pattern = new RegExp(`(${words.join('|')})`, 'gi');
  return snippet
    .split(pattern)
    .map((text, partIndex) => ({ text, isMatch: partIndex % 2 === 1 }))
    .filter((part) => part.text.length > 0);
}

export function readHitKey(hit: CoursePageHit): string {
  return `${hit.courseId}:${hit.moduleId ?? ''}:${hit.sectionId ?? ''}:${hit.kind}:${hit.title}`;
}
