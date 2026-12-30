import '@/mobile/installBrowserGlobals';

import { AppScreen } from '@/mobile/components/AppScreen';
import { AccountScreen } from '@/mobile/account/AccountScreen';

export const metadata = { title: 'Account' };

const AccountPage = () => (
  <AppScreen>
    <AccountScreen />
  </AppScreen>
);

export default AccountPage;
