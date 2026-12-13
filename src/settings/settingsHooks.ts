import { useConvexAuth, useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import type { AccountProfile } from '../types';

export function useSignedInProfile(): AccountProfile | null | undefined {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const profile = useQuery(anyApi.wallet.me, isAuthenticated ? {} : 'skip') as AccountProfile | null | undefined;
  if (isLoading) return undefined;
  if (!isAuthenticated) return null;
  return profile;
}
