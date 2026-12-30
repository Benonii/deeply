import { ArrowDownUp, Search } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { takeCourseSearchFocus } from './courseSearchFocus';
import { COURSE_FILTERS, COURSE_SORTS, readCourseSort } from './courseList';

import type { CourseFilter, CourseSort } from '../types';

interface CoursesToolbarProps {
  searchText: string;
  filter: CourseFilter;
  sort: CourseSort;
  onSearch: (searchText: string) => void;
  onFilter: (filter: CourseFilter) => void;
  onSort: (sort: CourseSort) => void;
}

export const CoursesToolbar = ({ searchText, filter, sort, onSearch, onFilter, onSort }: CoursesToolbarProps) => {
  const searchReference = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (takeCourseSearchFocus()) searchReference.current?.focus();
  }, []);
  return (
    <div className="courses-tools">
      <label className="courses-search">
        <Search aria-hidden />
        <input
          ref={searchReference}
          type="search"
          placeholder="Search courses"
          aria-label="Search courses and what is inside them"
          value={searchText}
          onChange={(event) => onSearch(event.target.value)}
        />
      </label>
      <fieldset className="courses-filter" aria-label="Filter by progress">
        {COURSE_FILTERS.map((option) => (
          <button
            key={option.key}
            type="button"
            aria-pressed={filter === option.key}
            onClick={() => onFilter(option.key)}
          >
            {option.label}
          </button>
        ))}
      </fieldset>
      <label className="courses-sort">
        <ArrowDownUp aria-hidden />
        <select aria-label="Sort courses" value={sort} onChange={(event) => onSort(readCourseSort(event.target.value))}>
          {COURSE_SORTS.map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
};
