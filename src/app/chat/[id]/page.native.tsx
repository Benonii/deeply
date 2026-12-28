import '@/mobile/installBrowserGlobals';

import { useRouteParams } from '@farm.js/native';

import { ChatScreen } from '@/mobile/chat/ChatScreen';
import { AppScreen } from '@/mobile/components/AppScreen';

export const metadata = { title: 'Chat' };

const ChatPage = () => {
  const { id } = useRouteParams();
  const chatId = String(id);
  return (
    <AppScreen>
      <ChatScreen key={chatId} chatId={chatId} />
    </AppScreen>
  );
};

export default ChatPage;
