import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import type { ConvexReactClient } from 'convex/react';
import { ConvexBetterAuthProvider } from '@convex-dev/better-auth/react';
import { getPublicEnv } from '@farm.js/core/env';
import { readConvexReactClient } from '@farm.js/convex/client';
import { makeAuthClient, setAuthClient } from '../lib/authClient';
import { withSteadyConvexToken } from './steadyConvexToken';
import { BackendUnavailable } from './BackendUnavailable';
import { ErrorBoundary } from './ErrorBoundary';
import { AccountHost } from '../account/host';
import { anyApi } from 'convex/server';
import { getProgress, setProgress, useProgress } from '../engine/progress';
import { useIsMounted } from '../lib/hooks';
import { deviceId, readProgressHydration, readSettledLearner, settleBrowserLearner } from './browserLearner';

import type { AccountProfile } from '../types';

export const api = anyApi;

function openConnectionBeforeFirstRender() {
  if (typeof window === 'undefined') return;
  const deploymentURL = getPublicEnv('CONVEX_URL');
  if (!deploymentURL) return;
  readConvexReactClient(deploymentURL).connectionState();
}

openConnectionBeforeFirstRender();

const ConnectedClientContext = React.createContext<ConvexReactClient | null>(null);
export const useConvexClient = () => React.useContext(ConnectedClientContext);

function ProgressSync() {
  const { isLoading: isAuthLoading, isAuthenticated } = useConvexAuth();
  const account = useQuery(api.wallet.me) as AccountProfile | null | undefined;
  const learner = readSettledLearner(isAuthLoading, isAuthenticated, account);
  const [settled, setSettled] = useState<{ learner: string | null; deviceId: string } | null>(null);
  const isSettled = settled !== null && settled.learner === learner;
  const remote = useQuery(api.progress.get, isSettled ? { deviceId: settled.deviceId } : 'skip');
  const save = useMutation(api.progress.save);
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
  return null;
}

function ConnectedProviders({ children }: { children?: React.ReactNode }) {
  return (
    <>
      <ProgressSync />
      <AccountHost />
      {children}
    </>
  );
}

function DeploymentConvexProvider({ url, children }: { url: string; children?: React.ReactNode }) {
  const setup = useMemo(() => {
    const authClient = makeAuthClient();
    setAuthClient(authClient);
    return { client: readConvexReactClient(url), authClient: withSteadyConvexToken(authClient) };
  }, [url]);
  return (
    <ConvexBetterAuthProvider client={setup.client} authClient={setup.authClient}>
      <ConnectedClientContext.Provider value={setup.client}>
        <ErrorBoundary fallback={<BackendUnavailable />}>
          <ConnectedProviders>{children}</ConnectedProviders>
        </ErrorBoundary>
      </ConnectedClientContext.Provider>
    </ConvexBetterAuthProvider>
  );
}

export function ConvexClientProvider({ url, children }: { url: string; children?: React.ReactNode }) {
  const isMounted = useIsMounted();
  if (!isMounted) return <ConnectedClientContext.Provider value={null}>{children}</ConnectedClientContext.Provider>;
  return <DeploymentConvexProvider url={url}>{children}</DeploymentConvexProvider>;
}
