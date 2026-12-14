import { useEffect, useState } from 'react';
import { useAction, useConvexAuth } from 'convex/react';
import { anyApi } from 'convex/server';

import { PAGE_SEARCH_MIN_LENGTH } from '../../convex/courseSearch/pageSearch';
import { normalizeSearch } from './courseList';

import type { CoursePageSearch } from '../../convex/courseSearch/types';
import type { CourseHitsState, FinishedCourseSearch } from '../types';

const SEARCH_DELAY_MS = 300;

const IDLE_HITS: CourseHitsState = { hits: [], status: 'idle' };

const SEARCHING_HITS: CourseHitsState = { hits: [], status: 'searching' };

function readHitsState(searchOutcome: CoursePageSearch): CourseHitsState {
  if (searchOutcome.kind === 'searched') return { hits: searchOutcome.hits, status: 'searched' };
  if (searchOutcome.kind === 'rate') return { hits: [], status: 'rateLimited' };
  return IDLE_HITS;
}

export function useCourseHits(searchText: string): CourseHitsState {
  const { isAuthenticated } = useConvexAuth();
  const searchMine = useAction(anyApi.courseSearch.search.searchMine);
  const query = normalizeSearch(searchText);
  const isSearchable = isAuthenticated && query.length >= PAGE_SEARCH_MIN_LENGTH;
  const [finished, setFinished] = useState<FinishedCourseSearch | null>(null);

  useEffect(() => {
    if (!isSearchable) return;
    let isCurrent = true;
    const timer = window.setTimeout(() => {
      searchMine({ query })
        .then((searchOutcome: CoursePageSearch) => {
          if (isCurrent) setFinished({ query, hitsState: readHitsState(searchOutcome) });
        })
        .catch((caughtError: unknown) => {
          console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
          if (isCurrent) setFinished({ query, hitsState: { hits: [], status: 'failed' } });
        });
    }, SEARCH_DELAY_MS);
    return () => {
      isCurrent = false;
      window.clearTimeout(timer);
    };
  }, [isSearchable, query, searchMine]);

  if (!isSearchable) return IDLE_HITS;
  return finished?.query === query ? finished.hitsState : SEARCHING_HITS;
}
