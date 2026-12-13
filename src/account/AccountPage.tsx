import { useConvexAuth, useQuery } from 'convex/react';
import { anyApi } from 'convex/server';
import { getAuthClient } from '../lib/authClient';
import { FREE_PLAN_TEXT } from '../lib/allowance';
import { useConvexClient } from '../platform/convexClient';
import { AgentKeys } from './AgentKeys';
import { AppearanceSetting } from './AppearanceSetting';
import { ConnectedApps } from './ConnectedApps';
import { Avatar, openSignIn } from './index';
import { PlanSection } from './PlanSection';

import type { AccountProfile } from '../types';

const api = anyApi;

export function AccountPage() {
  const client = useConvexClient();
  if (!client) {
    return (
      <div className="acc-page">
        <header className="acc-head">
          <h1>Account</h1>
        </header>
        <p className="acc-muted">Accounts need a Convex backend. This build isn't connected to one.</p>
        <AppearanceSetting />
      </div>
    );
  }
  return <AccountPageInner />;
}

function AccountPageInner() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const me = useQuery(api.wallet.me) as AccountProfile | null | undefined;

  if (isLoading || me === undefined)
    return (
      <div className="acc-page">
        <p className="acc-muted">Loading your account…</p>
      </div>
    );
  if (!isAuthenticated || !me) {
    return (
      <div className="acc-page">
        <header className="acc-head">
          <h1>Account</h1>
          <p className="acc-lede">
            Sign in to keep your progress across devices, simplify explanations and generate your own courses. New
            accounts get {FREE_PLAN_TEXT}.
          </p>
        </header>
        <button className="acc-primary" onClick={() => openSignIn()}>
          Sign in
        </button>
        <AppearanceSetting />
      </div>
    );
  }

  return (
    <div className="acc-page">
      <header className="acc-head">
        <div className="acc-identity">
          <Avatar me={me} size={44} />
          <div>
            <h1>{me.name || 'Your account'}</h1>
            <p className="acc-muted">{me.email}</p>
          </div>
        </div>
        <button className="acc-secondary" onClick={() => getAuthClient()?.signOut()}>
          Sign out
        </button>
      </header>

      <PlanSection />

      <AppearanceSetting />

      <ConnectedApps />

      <AgentKeys />
    </div>
  );
}
