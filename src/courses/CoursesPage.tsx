import { useMemo, useState } from 'react';
import { useConvexAuth } from 'convex/react';
import { Link } from '@farm.js/core/client';
import { SquarePen } from 'lucide-react';

import { openSignIn } from '../account';
import { useChatRows } from '../chat/chatHooks';
import { CourseBox } from './CourseBox';
import { CourseBoxSkeleton } from './CourseBoxSkeleton';
import { CourseHits } from './CourseHits';
import { filterCourseEntries, listCourseEntries, normalizeSearch } from './courseList';
import { searchCourseEntries, sortCourseEntries } from './courseList';
import { CoursesNotice } from './CoursesNotice';
import { CoursesToolbar } from './CoursesToolbar';
import { useCourseHits } from './useCourseHits';
import './courses.css';

import type { ReactNode } from 'react';
import type { CourseFilter, CourseHitsStatus, CourseSort } from '../types';
import type { ShownCourseEntry } from '../types';

const SKELETON_KEYS = ['first', 'second', 'third', 'fourth', 'fifth'];

const SIGN_IN_REASON = 'Sign in to see your courses.';

function readNoMatchText(status: CourseHitsStatus, searchText: string): string {
  if (status === 'rateLimited') return 'Searching inside courses is paused for a moment. Course titles still filter.';
  if (status === 'failed') return 'Searching inside courses failed. Course titles still filter.';
  return `Nothing in your courses matches "${searchText.trim()}".`;
}

function formatCourseCount(count: number): string {
  return `${count} course${count === 1 ? '' : 's'}`;
}

export const CoursesPage = () => {
  const { isLoading: isAuthLoading, isAuthenticated } = useConvexAuth();
  const { rows, rowsByID } = useChatRows();
  const [searchText, setSearchText] = useState('');
  const [filter, setFilter] = useState<CourseFilter>('all');
  const [sort, setSort] = useState<CourseSort>('opened');
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [now] = useState(() => Date.now());
  const courseHits = useCourseHits(searchText);
  const entries = useMemo(() => listCourseEntries(rows ?? []), [rows]);
  const shownEntries = useMemo(
    () => filterCourseEntries(searchCourseEntries(sortCourseEntries(entries, sort), searchText), filter),
    [entries, sort, searchText, filter]
  );
  const isListLoading = isAuthLoading || (isAuthenticated && rows === undefined);
  const isSearching = normalizeSearch(searchText).length > 0;
  const hasCourses = entries.length > 0;

  const toggleCourse = (chatId: string) => {
    setExpandedIds((wereExpanded) => {
      const expanded = new Set(wereExpanded);
      if (expanded.has(chatId)) expanded.delete(chatId);
      else expanded.add(chatId);
      return expanded;
    });
  };

  const isExpanded = (entry: ShownCourseEntry) =>
    (isSearching && entry.hasSubCourseMatch) || expandedIds.has(String(entry.row.id));

  const readNotice = (): ReactNode => {
    if (!isAuthenticated) {
      return (
        <CoursesNotice
          title="Your courses live here"
          text="Sign in and every course you ask for shows up on this page."
          action={
            <button className="btn primary" type="button" onClick={() => openSignIn(SIGN_IN_REASON)}>
              <span>Sign in</span>
            </button>
          }
        />
      );
    }
    if (!hasCourses) {
      return (
        <CoursesNotice
          title="No courses yet"
          text="Ask for a course in any chat and it lands here."
          action={
            <Link className="btn primary" href="/">
              <SquarePen aria-hidden />
              <span>New chat</span>
            </Link>
          }
        />
      );
    }
    if (shownEntries.length > 0) return null;
    if (isSearching) {
      if (courseHits.hits.length > 0 || courseHits.status === 'searching') return null;
      return (
        <CoursesNotice
          title="No matches"
          text={readNoMatchText(courseHits.status, searchText)}
          action={
            <button className="btn ghost" type="button" onClick={() => setSearchText('')}>
              <span>Clear search</span>
            </button>
          }
        />
      );
    }
    return <CoursesNotice title="Nothing here yet" text="No course fits this filter." />;
  };

  const notice = isListLoading ? null : readNotice();
  const hasTools = !isListLoading && isAuthenticated && hasCourses;

  return (
    <div className={`courses-page ${isSearching ? 'is-searching' : ''} ${notice ? 'has-notice' : ''}`}>
      <header className="courses-head">
        <div className="courses-title-group">
          <h1 className="courses-title">Courses</h1>
          {hasTools && <p className="courses-count">{formatCourseCount(entries.length)}</p>}
        </div>
        {hasTools && (
          <CoursesToolbar
            searchText={searchText}
            filter={filter}
            sort={sort}
            onSearch={setSearchText}
            onFilter={setFilter}
            onSort={setSort}
          />
        )}
      </header>
      {notice}
      {isListLoading && (
        <ul className="courses-list courses-boxes" aria-busy>
          {SKELETON_KEYS.map((key) => (
            <CourseBoxSkeleton key={key} />
          ))}
        </ul>
      )}
      {!notice && shownEntries.length > 0 && (
        <section className="courses-matches" aria-label="Courses">
          {isSearching && <h2 className="courses-section-title">Courses</h2>}
          <ul className="courses-list courses-boxes">
            {shownEntries.map((entry) => (
              <CourseBox
                key={String(entry.row.id)}
                entry={entry}
                isExpanded={isExpanded(entry)}
                now={now}
                onToggle={toggleCourse}
              />
            ))}
          </ul>
        </section>
      )}
      {!notice && isSearching && courseHits.hits.length > 0 && (
        <CourseHits hits={courseHits.hits} searchText={searchText} rowsByID={rowsByID} />
      )}
    </div>
  );
};
