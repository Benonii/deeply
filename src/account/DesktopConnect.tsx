import { useState } from 'react';
import { useConvexAuth, useMutation } from 'convex/react';
import { anyApi } from 'convex/server';
import { getAuthClient } from '../lib/authClient';
import { formatCheckCode, isPhonePairing, readPairingCodeFromURL } from '../lib/desktopPairing';
import { PAIRING_CODE_PATTERN } from '../../convex/lib/desktopPairing';
import { ConnectFrame } from './ConnectFrame';
import { requestSignIn } from './host';
import './account.css';

const api = anyApi;

const DESKTOP_APP = {
  name: 'desktop app',
  place: 'on your computer',
  nextStep: 'You can close this tab.',
  returnURL: null
};

const PHONE_APP = { name: 'phone app', place: 'on your phone', nextStep: '', returnURL: 'deeply://signed-in' };

export const DesktopConnect = () => {
  const [pairingCode] = useState(readPairingCodeFromURL);
  const [pairedApp] = useState(() => (isPhonePairing() ? PHONE_APP : DESKTOP_APP));
  const title = `Connect the ${pairedApp.name}`;
  const { isLoading, isAuthenticated } = useConvexAuth();
  const approve = useMutation(api.desktopSignIn.approve);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connectDesktop = async () => {
    setIsConnecting(true);
    setError(null);
    try {
      const response = await getAuthClient()?.oneTimeToken.generate();
      const oneTimeToken = response?.data?.token;
      if (!oneTimeToken) throw new Error(`Could not create a sign-in for the ${pairedApp.name}.`);
      await approve({ pairingCode, oneTimeToken });
      setIsConnected(true);
      if (pairedApp.returnURL) location.assign(pairedApp.returnURL);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : String(caughtError));
    } finally {
      setIsConnecting(false);
    }
  };

  if (!PAIRING_CODE_PATTERN.test(pairingCode)) {
    return (
      <ConnectFrame title={title}>
        <p className="acc-muted">This link is not valid. Start signing in from the Deeply {pairedApp.name}.</p>
      </ConnectFrame>
    );
  }
  if (isConnected) {
    return (
      <ConnectFrame title={title}>
        <p className="acc-lede">
          You're signed in on the {pairedApp.name}. {pairedApp.nextStep}
        </p>
        {pairedApp.returnURL && (
          <a className="acc-primary" href={pairedApp.returnURL}>
            Back to Deeply
          </a>
        )}
      </ConnectFrame>
    );
  }
  if (isLoading) {
    return (
      <ConnectFrame title={title}>
        <p className="acc-muted">Loading your account…</p>
      </ConnectFrame>
    );
  }
  return (
    <ConnectFrame title={title}>
      <p className="acc-lede">
        Only continue if the Deeply {pairedApp.name} {pairedApp.place} shows{' '}
        <span className="acc-code">{formatCheckCode(pairingCode)}</span>.
      </p>
      {isAuthenticated ? (
        <button type="button" className="acc-primary" disabled={isConnecting} onClick={connectDesktop}>
          {isConnecting ? 'Connecting…' : `Sign in the ${pairedApp.name}`}
        </button>
      ) : (
        <button
          type="button"
          className="acc-primary"
          onClick={() => requestSignIn({ reason: `Sign in here first, then approve the ${pairedApp.name}.` })}
        >
          Sign in
        </button>
      )}
      {error && <p className="acc-error">{error}</p>}
    </ConnectFrame>
  );
};
