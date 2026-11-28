'use client';

import { AppConsent } from '../account/AppConsent';
import { ClientOnly } from '../components/ClientOnly';
import { PlatformScreen } from '../platform/Shell';

export const PlatformConnectPage = () => (
  <ClientOnly>
    <PlatformScreen>
      <AppConsent />
    </PlatformScreen>
  </ClientOnly>
);
