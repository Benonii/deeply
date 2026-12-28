import '@/mobile/installBrowserGlobals';

import { AppScreen } from '@/mobile/components/AppScreen';
import { ChatsScreen } from '@/mobile/chats/ChatsScreen';

export const metadata = { title: 'Chats' };

const ChatsPage = () => (
  <AppScreen>
    <ChatsScreen />
  </AppScreen>
);

export default ChatsPage;
