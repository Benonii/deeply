import { useEffect, useState } from 'react';
import { useAction, useConvexAuth } from 'convex/react';
import { anyApi } from 'convex/server';

import { normalizeSearch } from './courseList';

import type { CoursePageSearch, CourseRowHit } from '../../convex/courseSearch/types';

const SEARCH_DELAY_MS = 300;

const MIN_SEARCH_LENGTH = 2;

export interface CourseHitsState {
  hits: CourseRowHit[];
  isSearching: boolean;
  isRateLimited: boolean;
}

interface FinishedSearch {
  query: string;
  searchOutcome: CoursePageSearch;
}

export function useCourseHits(searchText: string): CourseHitsState {
  const { isAuthenticated } = useConvexAuth();
  const searchMine = useAction(anyApi.courseSearch.search.searchMine);
  const query = normalizeSearch(searchText);
  const isSearchable = isAuthenticated && query.length >= MIN_SEARCH_LENGTH;
  const [finished, setFinished] = useState<FinishedSearch | null>(null);

  useEffect(() => {
    if (!isSearchable) return;
    let isCurrent = true;
    const timer = window.setTimeout(() => {
      searchMine({ query })
        .then((searchOutcome: CoursePageSearch) => {
          if (isCurrent) setFinished({ query, searchOutcome });
        })
        .catch((caughtError: unknown) => {
          console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
          if (isCurrent) setFinished({ query, searchOutcome: { kind: 'searched', hits: [] } });
        });
    }, SEARCH_DELAY_MS);
    return () => {
      isCurrent = false;
      window.clearTimeout(timer);
    };
  }, [isSearchable, query, searchMine]);

  if (!isSearchable) return { hits: [], isSearching: false, isRateLimited: false };
  const searchOutcome = finished?.query === query ? finished.searchOutcome : null;
  return {
    hits: searchOutcome?.kind === 'searched' ? searchOutcome.hits : [],
    isSearching: searchOutcome === null,
    isRateLimited: searchOutcome?.kind === 'rate'
  };
}
