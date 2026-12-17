export type SearchRowKind = 'course' | 'section' | 'term' | 'claim';

export interface SearchRowDraft {
  rowKey: string;
  kind: SearchRowKind;
  title: string;
  text: string;
  textHash: string;
  moduleNumber?: number;
  moduleId?: string;
  moduleTitle?: string;
  sectionId?: string;
  url?: string;
}

export interface CourseRowHit {
  kind: SearchRowKind;
  courseId: string;
  courseTitle: string;
  courseChatId: string | null;
  title: string;
  snippet: string;
  moduleNumber?: number;
  moduleId?: string;
  moduleTitle?: string;
  sectionId?: string;
  url?: string;
  link?: string;
}

export type CourseRowSearch = { kind: 'searched'; hits: CourseRowHit[] } | { kind: 'notIndexed' };

export interface CourseRowQuery {
  ownerId: string;
  query: string;
  courseId?: string;
  excludeCourseId?: string;
}

export interface OneCourseRowQuery {
  ownerId: string;
  query: string;
  courseId: string;
}

export interface OtherCoursesRowQuery {
  ownerId: string;
  query: string;
  excludeCourseId: string | null;
}

export interface CoursePageHit extends CourseRowHit {
  link: string;
}

export type CoursePageSearch =
  | { kind: 'searched'; hits: CoursePageHit[] }
  | { kind: 'signedOut' }
  | { kind: 'rate'; retryAfterMs: number };
