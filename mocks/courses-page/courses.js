const RING_RADIUS = 6.5;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const SKELETON_ROW_COUNT = 5;
const LONG_AGO_DAYS = 30;

const pageParameters = new URLSearchParams(window.location.search);
const relativeTimeFormat = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const shortDateFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });

function drawIcon(name, className) {
  return `<svg class="${className ?? ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;
}

function fillIconSlots() {
  for (const slot of document.querySelectorAll('[data-icon]')) {
    slot.insertAdjacentHTML('afterbegin', drawIcon(slot.dataset.icon));
  }
}

function readPercent(course) {
  if (!course.conceptCount) return null;
  return Math.round((course.conceptsPassed / course.conceptCount) * 100);
}

function readProgressColor(percent) {
  if (percent >= 67) return 'var(--progress-high)';
  if (percent >= 34) return 'var(--progress-middle)';
  return 'var(--progress-low)';
}

function formatOpenedTime(openedAgo) {
  const minutes = Math.round(openedAgo / MINUTE);
  if (minutes < 60) return relativeTimeFormat.format(-minutes, 'minute');
  const hours = Math.round(openedAgo / HOUR);
  if (hours < 24) return relativeTimeFormat.format(-hours, 'hour');
  const days = Math.round(openedAgo / DAY);
  if (days < LONG_AGO_DAYS) return relativeTimeFormat.format(-days, 'day');
  return shortDateFormat.format(new Date(Date.now() - openedAgo));
}

function drawRing(percent, color) {
  const offset = RING_LENGTH * (1 - percent / 100);
  return `<span class="chat-item-ring" style="color: ${color}"><svg viewBox="0 0 16 16" aria-hidden="true"><circle class="chat-item-ring-track" cx="8" cy="8" r="${RING_RADIUS}"/><circle class="chat-item-ring-fill" cx="8" cy="8" r="${RING_RADIUS}" stroke-dasharray="${RING_LENGTH}" stroke-dashoffset="${offset}"/></svg><span class="chat-item-ring-percent">${percent}% learned</span></span>`;
}

function drawProgress(course) {
  if (course.status === 'failed') return '';
  if (course.status === 'building') return '<span class="chat-item-spinner" aria-label="Building"></span>';
  const percent = readPercent(course);
  return drawRing(percent, readProgressColor(percent));
}

function readSubtitle(course) {
  if (course.status === 'failed') return `Build failed: ${course.reason}`;
  if (course.status === 'building') return `Building, ${course.stepsDone} of ${course.stepCount} steps`;
  const parts = [`${course.moduleCount} modules`];
  if (course.subCourses.length > 0) {
    parts.push(`${course.subCourses.length} sub-course${course.subCourses.length === 1 ? '' : 's'}`);
  }
  return parts.join(', ');
}

function drawRowEnd(course) {
  return `<span class="course-row-opened">${formatOpenedTime(course.openedAgo)}</span>
    <span class="course-row-progress">${drawProgress(course)}</span>`;
}

function drawSubCourse(subCourse) {
  return `<li class="course-row is-sub-course" style="--course-color: ${subCourse.color}"><a class="course-row-link" href="#">
    <span class="chat-item-mark">${drawIcon('cornerDownRight', 'chat-item-mark-icon')}</span>
    <span class="course-row-main"><span class="course-row-title">${subCourse.title}</span></span>
    ${drawRowEnd({ ...subCourse, status: 'ready' })}
  </a></li>`;
}

function drawExpandButton(course, isExpanded) {
  if (course.subCourses.length === 0) return '';
  const label = `${isExpanded ? 'Hide' : 'Show'} sub-courses of ${course.title}`;
  return `<button class="course-row-expand" type="button" aria-expanded="${isExpanded}" aria-label="${label}">${drawIcon('chevronDown')}</button>`;
}

function drawCourse(course, visibleSubCourses, isExpanded) {
  const subCourseList = visibleSubCourses.length
    ? `<div class="course-sub-panel"><ul class="course-sub-list">${visibleSubCourses.map(drawSubCourse).join('')}</ul></div>`
    : '';
  const expandedClass = isExpanded ? ' is-expanded' : '';
  return `<li class="course-row is-${course.status}${expandedClass}" style="--course-color: ${course.color}"><a class="course-row-link" href="#">
    <span class="chat-item-mark">${drawIcon(course.icon, 'chat-item-mark-icon')}</span>
    <span class="course-row-main">
      <span class="course-row-title">${course.title}</span>
      <span class="course-row-subtitle">${readSubtitle(course)}<span class="course-row-subtitle-opened">, ${formatOpenedTime(course.openedAgo)}</span></span>
    </span>
    ${drawRowEnd(course)}
  </a>${drawExpandButton(course, isExpanded)}${subCourseList}</li>`;
}

function readLatestOpened(course) {
  return Math.min(course.openedAgo, ...course.subCourses.map((subCourse) => subCourse.openedAgo));
}

function readSortValue(course, sortKey) {
  if (sortKey === 'name') return course.title;
  if (sortKey === 'progress') return -(readPercent(course) ?? -1);
  return readLatestOpened(course);
}

function sortCourses(courses, sortKey) {
  return [...courses].sort((first, second) => {
    const firstValue = readSortValue(first, sortKey);
    const secondValue = readSortValue(second, sortKey);
    if (typeof firstValue === 'string') return firstValue.localeCompare(secondValue);
    return firstValue - secondValue;
  });
}

function matchesSearch(title, searchText) {
  return title.toLowerCase().includes(searchText);
}

function filterCourses(courses, searchText) {
  if (!searchText) return courses.map((course) => ({ course, visibleSubCourses: course.subCourses }));
  return courses
    .map((course) => {
      const matchingSubCourses = course.subCourses.filter((subCourse) => matchesSearch(subCourse.title, searchText));
      const isMatch = matchesSearch(course.title, searchText);
      return { course, visibleSubCourses: isMatch ? course.subCourses : matchingSubCourses, isMatch };
    })
    .filter((entry) => entry.isMatch || entry.visibleSubCourses.length > 0);
}

function drawNotice(title, text, actionHTML) {
  return `<li class="courses-notice"><p class="courses-notice-title">${title}</p><p class="chat-note">${text}</p>${actionHTML}</li>`;
}

function readGroupKey(course) {
  if (course.status !== 'ready') return 'started';
  const percent = readPercent(course);
  if (percent === 100) return 'finished';
  if (percent === 0) return 'fresh';
  return 'started';
}

const expandedCourseTitles = new Set();

function readIsExpanded(entry, searchText) {
  if (pageParameters.get('expand') === 'all') return true;
  if (searchText && entry.visibleSubCourses.length > 0) return true;
  return expandedCourseTitles.has(entry.course.title);
}

function drawEntries(entries, searchText) {
  return entries.map((entry) => drawCourse(entry.course, entry.visibleSubCourses, readIsExpanded(entry, searchText))).join('');
}

function toggleCourse(event) {
  const button = event.target.closest('.course-row-expand');
  if (!button) return;
  const row = button.closest('.course-row');
  const isExpanded = !row.classList.contains('is-expanded');
  const title = row.querySelector('.course-row-title').textContent;
  row.classList.toggle('is-expanded', isExpanded);
  button.setAttribute('aria-expanded', String(isExpanded));
  button.setAttribute('aria-label', `${isExpanded ? 'Hide' : 'Show'} sub-courses of ${title}`);
  if (isExpanded) expandedCourseTitles.add(title);
  if (!isExpanded) expandedCourseTitles.delete(title);
}

function readActiveFilter() {
  return document.querySelector('#course-filter [aria-pressed="true"]').dataset.filter;
}

function selectFilter(event) {
  const button = event.target.closest('button');
  if (!button) return;
  for (const filterButton of document.querySelectorAll('#course-filter button')) {
    filterButton.setAttribute('aria-pressed', String(filterButton === button));
  }
  renderList();
}

function applyFilter(entries) {
  const filter = readActiveFilter();
  if (filter === 'all') return entries;
  return entries.filter((entry) => readGroupKey(entry.course) === filter);
}

function markWords(text, searchText) {
  const escapedSearchText = searchText.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
  const pattern = new RegExp(`(${escapedSearchText})`, 'gi');
  return text.replace(pattern, '<mark>$1</mark>');
}

function findModuleHits(searchText) {
  if (searchText.length < 2) return [];
  return MOCK_MODULE_HITS.filter((hit) => hit.words.some((word) => word.startsWith(searchText) || searchText.includes(word)));
}

function drawModuleHit(hit, searchText) {
  return `<li class="course-row course-hit" style="--course-color: ${hit.color}"><a class="course-row-link" href="#">
    <span class="chat-item-mark">${drawIcon(hit.icon, 'chat-item-mark-icon')}</span>
    <span class="course-row-main">
      <span class="course-row-title">${markWords(hit.title, searchText)}</span>
      <span class="course-hit-snippet">${markWords(hit.snippet, searchText)}</span>
      <span class="course-row-subtitle">${hit.courseTitle}, module ${hit.moduleNumber}: ${hit.moduleTitle}</span>
    </span>
  </a></li>`;
}

function renderModuleHits(searchText) {
  const hitSection = document.getElementById('course-hits');
  const hits = findModuleHits(searchText);
  hitSection.hidden = hits.length === 0;
  document.getElementById('course-hit-list').innerHTML = hits.map((hit) => drawModuleHit(hit, searchText)).join('');
  return hits.length;
}

function drawSkeletonRows() {
  return Array.from({ length: SKELETON_ROW_COUNT }, () => {
    return `<li class="course-row is-skeleton" aria-hidden="true"><span class="course-row-link">
      <span class="chat-item-mark skel"></span>
      <span class="course-row-main"><span class="skel skel-text course-skeleton-title"></span><span class="skel skel-text course-skeleton-subtitle"></span></span>
      <span class="course-row-opened"><span class="skel skel-text course-skeleton-opened"></span></span>
      <span class="course-row-progress"><span class="skel course-skeleton-ring"></span></span>
    </span></li>`;
  }).join('');
}

function countSubCourses(courses) {
  return courses.reduce((total, course) => total + course.subCourses.length, 0);
}

function renderCount(courses) {
  const countElement = document.getElementById('course-count');
  const subCourseCount = countSubCourses(courses);
  const subCourseText = subCourseCount ? `, ${subCourseCount} sub-courses` : '';
  countElement.textContent = courses.length ? `${courses.length} courses${subCourseText}` : '';
}

function renderList() {
  const listElement = document.getElementById('course-list');
  const state = pageParameters.get('state');
  if (state === 'loading') {
    listElement.innerHTML = drawSkeletonRows();
    return;
  }
  const courses = state === 'empty' ? [] : MOCK_COURSES;
  renderCount(courses);
  document.getElementById('course-tools').hidden = courses.length === 0;
  if (courses.length === 0) {
    listElement.innerHTML = drawNotice(
      'No courses yet',
      'Ask for a course in any chat and it lands here.',
      `<a class="btn primary" href="#">${drawIcon('squarePen')}<span>New chat</span></a>`
    );
    return;
  }
  const searchText = document.getElementById('course-search').value.trim().toLowerCase();
  const sortKey = document.getElementById('course-sort').value;
  const entries = applyFilter(filterCourses(sortCourses(courses, sortKey), searchText));
  const hitCount = renderModuleHits(searchText);
  document.body.dataset.searching = String(searchText.length > 0);
  if (entries.length === 0 && hitCount > 0) {
    listElement.innerHTML = '';
    return;
  }
  if (entries.length === 0 && !searchText) {
    listElement.innerHTML = drawNotice('Nothing here yet', 'No course matches this filter.', '');
    return;
  }
  if (entries.length === 0) {
    listElement.innerHTML = drawNotice(
      'No matches',
      `Nothing in your courses matches "${searchText}".`,
      '<button class="btn ghost" type="button" id="clear-search">Clear search</button>'
    );
    document.getElementById('clear-search').addEventListener('click', clearSearch);
    return;
  }
  listElement.innerHTML = drawEntries(entries, searchText);
}

function clearSearch() {
  const searchInput = document.getElementById('course-search');
  searchInput.value = '';
  searchInput.focus();
  renderList();
}

function renderSidebarItems() {
  const courseItems = MOCK_COURSES.slice(0, 4).map((course) => {
    return `<div class="chat-item" style="--course-color: ${course.color}"><a class="chat-item-trigger" href="#"><span class="chat-item-mark">${drawIcon(course.icon, 'chat-item-mark-icon')}</span><span class="chat-item-title">${course.title}</span></a></div>`;
  });
  const chatItems = MOCK_CHATS.map((chat) => {
    return `<div class="chat-item"><a class="chat-item-trigger" href="#"><span class="chat-item-mark is-chat">${drawIcon(chat.icon, 'chat-item-mark-icon')}</span><span class="chat-item-title">${chat.title}</span></a></div>`;
  });
  document.getElementById('side-items').innerHTML = [...courseItems, ...chatItems].join('');
}

function applyPageOptions() {
  if (pageParameters.get('scheme') === 'dark') document.documentElement.dataset.scheme = 'dark';
  if (pageParameters.get('search')) document.getElementById('course-search').value = pageParameters.get('search');
  const filter = pageParameters.get('filter');
  if (filter) {
    for (const filterButton of document.querySelectorAll('#course-filter button')) {
      filterButton.setAttribute('aria-pressed', String(filterButton.dataset.filter === filter));
    }
  }
}

function toggleSidebar() {
  document.querySelector('.chat-shell').classList.toggle('is-sidebar-shown');
}

applyPageOptions();
fillIconSlots();
renderSidebarItems();
renderList();
document.getElementById('course-search').addEventListener('input', renderList);
document.getElementById('course-sort').addEventListener('change', renderList);
document.getElementById('course-filter').addEventListener('click', selectFilter);
document.getElementById('course-list').addEventListener('click', toggleCourse);
document.querySelector('.chat-menu').addEventListener('click', toggleSidebar);
