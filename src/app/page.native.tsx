import '@/mobile/installBrowserGlobals';

import { AppScreen } from '@/mobile/components/AppScreen';
import { HomeScreen } from '@/mobile/home/HomeScreen';

export const metadata = { title: 'Deeply' };

const HomePage = () => (
  <AppScreen>
    <HomeScreen />
  </AppScreen>
);

export default HomePage;
