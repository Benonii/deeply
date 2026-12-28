import React, { useMemo } from 'react';
import { useConvexAuth } from 'convex/react';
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
import { useIsMounted } from '../lib/hooks';
import { useProgressSync } from './progressSyncHooks';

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
  const { isLoading, isAuthenticated } = useConvexAuth();
  useProgressSync(isLoading, isAuthenticated);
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
