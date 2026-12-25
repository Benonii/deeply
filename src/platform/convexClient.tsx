import React, { useEffect, useMemo, useRef } from 'react';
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
import { readProgressQueryInput } from '../engine/progressQuery';
import { useIsMounted } from '../lib/hooks';

export const api = anyApi;

function openConnectionBeforeFirstRender() {
  if (typeof window === 'undefined') return;
  const deploymentURL = getPublicEnv('CONVEX_URL');
  if (!deploymentURL) return;
  readConvexReactClient(deploymentURL).connectionState();
}

openConnectionBeforeFirstRender();

export function deviceId() {
  try {
    let id = localStorage.getItem('convex-academy-device');
    if (!id) {
      id = Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem('convex-academy-device', id);
    }
    return id;
  } catch {
    return 'anon';
  }
}

const ConnectedClientContext = React.createContext<ConvexReactClient | null>(null);
export const useConvexClient = () => React.useContext(ConnectedClientContext);

function ProgressSync() {
  const id = useMemo(deviceId, []);
  const { isLoading: isAuthLoading } = useConvexAuth();
  const remote = useQuery(api.progress.get, readProgressQueryInput(id, isAuthLoading));
  const save = useMutation(api.progress.save);
  const { all: progress } = useProgress();
  const hydrated = useRef(false);

  useEffect(() => {
    if (remote === undefined || hydrated.current) return;
    hydrated.current = true;
    if (remote) {
      const local = getProgress();
      setProgress({
        done: { ...remote.done, ...local.done },
        challenges: { ...remote.challenges, ...local.challenges }
      });
    }
  }, [remote]);

  useEffect(() => {
    if (!hydrated.current) return;
    const timer = setTimeout(() => {
      save({ deviceId: id, ...progress }).catch(() => {});
    }, 600);
    return () => clearTimeout(timer);
  }, [progress, id, save]);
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
