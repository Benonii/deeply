import { useState } from 'react';
import { Keyboard } from 'react-native';
import { useNavigate } from '@farm.js/native';
import { useMutation } from 'convex/react';
import { anyApi } from 'convex/server';

import { showToast } from '../../engine/toast';
import { readChatPath } from '../../lib/routes';
import { askQuestion } from './liveTurns';

const START_FAILED_MESSAGE = "Couldn't start the chat. Check your connection.";

export function useNewChat() {
  const navigate = useNavigate();
  const createChat = useMutation(anyApi.chats.create);
  const [isStarting, setIsStarting] = useState(false);
  const askInNewChat = async (question: string): Promise<boolean> => {
    setIsStarting(true);
    try {
      const chatId = (await createChat({})) as string | null;
      if (chatId === null) throw new Error('The chat was not created.');
      askQuestion(chatId, question, null);
      Keyboard.dismiss();
      navigate(readChatPath(chatId));
      return true;
    } catch {
      showToast(START_FAILED_MESSAGE);
      return false;
    } finally {
      setIsStarting(false);
    }
  };
  return { askInNewChat, isStarting };
}
