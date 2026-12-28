import { useEffect, useState } from 'react';
import { ToastAndroid } from 'react-native';

import { registerToast } from '../engine/toast';
import { startSession } from './session';

let syncOwner: object | null = null;

const waitingScreens = new Set<() => void>();

registerToast((message) => {
  if (message !== null) ToastAndroid.show(message, ToastAndroid.SHORT);
});

export function useAppStart() {
  useEffect(startSession, []);
}

export function useIsProgressOwner(): boolean {
  const [screen] = useState(() => ({}));
  const [isOwner, setIsOwner] = useState(false);
  useEffect(() => {
    const claim = () => {
      if (syncOwner !== null) return;
      syncOwner = screen;
      setIsOwner(true);
    };
    waitingScreens.add(claim);
    claim();
    return () => {
      waitingScreens.delete(claim);
      if (syncOwner !== screen) return;
      syncOwner = null;
      for (const claimNext of waitingScreens) claimNext();
    };
  }, [screen]);
  return isOwner;
}
