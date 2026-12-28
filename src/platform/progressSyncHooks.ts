import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { getProgress, setProgress, useProgress } from '../engine/progress';
import { deviceId, readProgressHydration, readSettledLearner, settleBrowserLearner } from './browserLearner';

import type { AccountProfile } from '../types';

export function useProgressSync(isAuthLoading: boolean, isAuthenticated: boolean) {
  const account = useQuery(anyApi.wallet.me) as AccountProfile | null | undefined;
  const learner = readSettledLearner(isAuthLoading, isAuthenticated, account);
  const [settled, setSettled] = useState<{ learner: string | null; deviceId: string } | null>(null);
  const isSettled = settled !== null && settled.learner === learner;
  const remote = useQuery(anyApi.progress.get, isSettled ? { deviceId: settled.deviceId } : 'skip');
  const save = useMutation(anyApi.progress.save);
  const { all: progress } = useProgress();
  const hydrated = useRef(false);

  useEffect(() => {
    hydrated.current = false;
    if (learner === undefined) return;
    settleBrowserLearner(learner);
    setSettled({ learner, deviceId: deviceId() });
  }, [learner]);

  useEffect(() => {
    if (remote === undefined || hydrated.current) return;
    hydrated.current = true;
    const hydration = readProgressHydration(
      remote && { done: remote.done, challenges: remote.challenges },
      getProgress()
    );
    if (hydration.kind === 'merge') setProgress(hydration.progress);
    if (hydration.kind === 'save' && settled)
      save({ deviceId: settled.deviceId, ...hydration.progress }).catch(() => {});
  }, [remote, settled, save]);

  useEffect(() => {
    if (!hydrated.current || !settled) return;
    const timer = setTimeout(() => {
      save({ deviceId: settled.deviceId, ...progress }).catch(() => {});
    }, 600);
    return () => clearTimeout(timer);
  }, [progress, settled, save]);
}
