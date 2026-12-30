import { navigateTo } from '@farm.js/core/client';

const COURSE_SEARCH_SELECTOR = '.courses-search input';

let isFocusRequested = false;

export function openCourseSearch() {
  const searchField = document.querySelector<HTMLInputElement>(COURSE_SEARCH_SELECTOR);
  if (searchField) {
    searchField.select();
    return;
  }
  isFocusRequested = true;
  navigateTo('/courses');
}

export function takeCourseSearchFocus(): boolean {
  const wasFocusRequested = isFocusRequested;
  isFocusRequested = false;
  return wasFocusRequested;
}
