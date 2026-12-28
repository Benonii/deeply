import { useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import { serverUrl } from '@farm.js/native';
import { useMutation, useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { createPairingCode, DESKTOP_CONNECT_PATH, PHONE_PAIRING_QUERY } from '../lib/desktopPairing';
import { postOneTimeToken } from './accountRequests';
import { forgetPendingPairing, readPendingPairing, savePendingPairing } from './pendingPairing';
import { connectSession } from './session';

import type { SignInPhase } from './types';

const FINISH_FAILED_MESSAGE = 'Sign-in did not finish. Try again.';

const EXPIRED_MESSAGE = 'That sign-in expired. Try again.';

const BROWSER_FAILED_MESSAGE = 'Your browser did not open. Type the link below into it instead.';

function readFirstPhase(): SignInPhase {
  const pairingCode = readPendingPairing();
  return pairingCode ? { kind: 'waiting', pairingCode } : { kind: 'idle' };
}

export function readConnectAddress(pairingCode: string): string {
  return serverUrl(`${DESKTOP_CONNECT_PATH}?code=${pairingCode}&${PHONE_PAIRING_QUERY}`);
}

export function useBrowserSignIn() {
  const [phase, setPhase] = useState<SignInPhase>(readFirstPhase);
  const [browserProblem, setBrowserProblem] = useState<string | null>(null);
  const pairingCode = phase.kind === 'waiting' ? phase.pairingCode : null;
  const pairing = useQuery(anyApi.desktopSignIn.status, pairingCode ? { pairingCode } : 'skip');
  const claimPairing = useMutation(anyApi.desktopSignIn.claim);
  const claimedCode = useRef<string | null>(null);
  const isApproved = pairing?.isApproved === true;

  useEffect(() => {
    if (!pairingCode || !isApproved || claimedCode.current === pairingCode) return;
    claimedCode.current = pairingCode;
    forgetPendingPairing();
    setPhase({ kind: 'finishing' });
    claimPairing({ pairingCode })
      .then(async (oneTimeToken: string | null) => {
        if (oneTimeToken === null) return setPhase({ kind: 'problem', message: EXPIRED_MESSAGE });
        await postOneTimeToken(oneTimeToken);
        connectSession();
      })
      .catch(() => setPhase({ kind: 'problem', message: FINISH_FAILED_MESSAGE }));
  }, [pairingCode, isApproved, claimPairing]);

  const openBrowser = (code: string) => {
    setBrowserProblem(null);
    Linking.openURL(readConnectAddress(code)).catch(() => setBrowserProblem(BROWSER_FAILED_MESSAGE));
  };
  const start = () => {
    const code = createPairingCode();
    savePendingPairing(code);
    setPhase({ kind: 'waiting', pairingCode: code });
    openBrowser(code);
  };
  const cancel = () => {
    forgetPendingPairing();
    setPhase({ kind: 'idle' });
  };
  return { phase, browserProblem, start, cancel, openBrowser };
}
