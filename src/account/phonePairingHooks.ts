import { useEffect, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { getAuthClient } from '../lib/authClient';
import { createPairingCode, DESKTOP_CONNECT_PATH, formatCheckCode, PHONE_PAIRING_QUERY } from '../lib/desktopPairing';
import { forgetPendingPairing, readPendingPairing, savePendingPairing } from '../lib/pendingPairing';
import { askPhoneApp } from '../lib/phoneApp';

function openConnectPage(pairingCode: string) {
  askPhoneApp({ action: 'open-browser', path: `${DESKTOP_CONNECT_PATH}?code=${pairingCode}&${PHONE_PAIRING_QUERY}` });
}

async function signInWithToken(oneTimeToken: string | null) {
  if (!oneTimeToken) throw new Error('That sign-in expired. Try again.');
  const response = await getAuthClient()?.oneTimeToken.verify({ token: oneTimeToken });
  if (!response?.data) throw new Error('Sign-in did not finish. Try again.');
  location.reload();
}

export function usePhonePairing() {
  const [pairingCode, setPairingCode] = useState(readPendingPairing);
  const pairing = useQuery(anyApi.desktopSignIn.status, pairingCode ? { pairingCode } : 'skip') as
    | { isApproved: boolean }
    | undefined;
  const claim = useMutation(anyApi.desktopSignIn.claim);
  const [isFinishing, setIsFinishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isApproved = pairing?.isApproved ?? false;

  useEffect(() => {
    if (!isApproved || !pairingCode) return;
    setIsFinishing(true);
    forgetPendingPairing();
    claim({ pairingCode })
      .then(signInWithToken)
      .catch((caughtError: unknown) => {
        setError(caughtError instanceof Error ? caughtError.message : String(caughtError));
        setPairingCode(null);
        setIsFinishing(false);
      });
  }, [isApproved, claim, pairingCode]);

  const openSignInPage = () => {
    const code = pairingCode ?? createPairingCode();
    setError(null);
    savePendingPairing(code);
    setPairingCode(code);
    openConnectPage(code);
  };
  return { openSignInPage, checkCode: pairingCode && formatCheckCode(pairingCode), isFinishing, error };
}
