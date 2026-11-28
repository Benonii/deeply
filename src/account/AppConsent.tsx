import { useState } from 'react';
import { useConvexAuth } from 'convex/react';
import { readAuthorizationRequest } from '../lib/appConsent';
import { ConnectFrame } from './ConnectFrame';
import { ConsentCard } from './ConsentCard';
import { requestSignIn } from './host';
import './account.css';

const CONNECT_TITLE = 'Connect an app to Deeply';

export const AppConsent = () => {
  const [authorizationRequest] = useState(() => readAuthorizationRequest(location.search));
  const { isLoading, isAuthenticated } = useConvexAuth();

  if (!authorizationRequest) {
    return (
      <ConnectFrame title={CONNECT_TITLE}>
        <p className="acc-muted">This link is not complete. Start connecting again from the app you came from.</p>
      </ConnectFrame>
    );
  }
  if (isLoading) {
    return (
      <ConnectFrame title={CONNECT_TITLE}>
        <p className="acc-muted">Loading your account…</p>
      </ConnectFrame>
    );
  }
  if (!isAuthenticated) {
    return (
      <ConnectFrame title={CONNECT_TITLE}>
        <p className="acc-lede">
          An app on <span className="acc-code">{authorizationRequest.redirectHost}</span> wants to use your Deeply
          account. Sign in first, then choose whether to allow it.
        </p>
        <button
          type="button"
          className="acc-primary"
          onClick={() => requestSignIn({ reason: 'Sign in to choose whether to connect the app.' })}
        >
          Sign in
        </button>
      </ConnectFrame>
    );
  }
  return (
    <ConnectFrame title={CONNECT_TITLE}>
      <ConsentCard authorizationRequest={authorizationRequest} />
    </ConnectFrame>
  );
};
