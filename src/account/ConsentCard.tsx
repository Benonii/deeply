import { useEffect, useState } from 'react';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';
import { getAuthClient } from '../lib/authClient';
import { answerConsent, describeScope, fetchPublicClient } from '../lib/appConsent';

import type { AccountProfile, AuthorizationRequestView, PublicOAuthClient } from '../types';

const api = anyApi;

interface ConsentCardProps {
  authorizationRequest: AuthorizationRequestView;
}

export const ConsentCard = ({ authorizationRequest }: ConsentCardProps) => {
  const me = useQuery(api.wallet.me) as AccountProfile | null | undefined;
  const [client, setClient] = useState<PublicOAuthClient | null | undefined>(undefined);
  const [answering, setAnswering] = useState<'allow' | 'deny' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchPublicClient(authorizationRequest.clientID).then(setClient, () => setClient(null));
  }, [authorizationRequest.clientID]);

  const answer = async (shouldAccept: boolean) => {
    setAnswering(shouldAccept ? 'allow' : 'deny');
    setError(null);
    try {
      location.href = await answerConsent(shouldAccept);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : String(caughtError));
      setAnswering(null);
    }
  };

  if (client === undefined) return <p className="acc-muted">Loading the app's details…</p>;
  if (client === null) {
    return <p className="acc-error">This app is not registered with Deeply. Start connecting again from the app.</p>;
  }
  const clientName = client.client_name?.trim() ? client.client_name : 'An unnamed app';
  return (
    <section className="acc-consent">
      <p className="acc-lede">
        <strong>{clientName}</strong> wants to use your Deeply account. After you allow it, you go back to{' '}
        <span className="acc-code">{authorizationRequest.redirectHost}</span>.
      </p>
      <ul className="acc-consent-scopes">
        {authorizationRequest.scopes.map((scope) => (
          <li key={scope}>{describeScope(scope)}</li>
        ))}
      </ul>
      {authorizationRequest.isLoopbackRedirect && (
        <p className="acc-notice">
          This app runs on your own computer. Allow it only if you just started connecting from an app you trust.
        </p>
      )}
      <div className="acc-consent-actions">
        <button type="button" className="acc-primary" disabled={!!answering} onClick={() => answer(true)}>
          {answering === 'allow' ? 'Connecting…' : 'Allow'}
        </button>
        <button type="button" className="acc-secondary" disabled={!!answering} onClick={() => answer(false)}>
          {answering === 'deny' ? 'Cancelling…' : 'Cancel'}
        </button>
      </div>
      {error && <p className="acc-error">{error}</p>}
      <p className="acc-fine">
        Signed in as {me?.email ?? '…'}.{' '}
        <button type="button" className="acc-link" onClick={() => getAuthClient()?.signOut()}>
          Use another account
        </button>
      </p>
    </section>
  );
};
