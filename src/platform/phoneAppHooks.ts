import { useEffect } from 'react';

import { useColorSchemeChoice } from '../engine/colorScheme';
import { askPhoneApp, isPhoneApp } from '../lib/phoneApp';
import { closeTopLayer } from '../lib/phoneBack';
import { PHONE_BACK_EVENT } from '../lib/phoneBackEvent';

function answerBack(event: Event) {
  if (closeTopLayer()) event.preventDefault();
}

export function usePhoneAppShell() {
  const colorSchemeChoice = useColorSchemeChoice();
  useEffect(() => {
    if (!isPhoneApp()) return;
    window.addEventListener(PHONE_BACK_EVENT, answerBack);
    return () => window.removeEventListener(PHONE_BACK_EVENT, answerBack);
  }, []);
  useEffect(() => {
    if (isPhoneApp()) askPhoneApp({ action: 'theme', choice: colorSchemeChoice });
  }, [colorSchemeChoice]);
}
