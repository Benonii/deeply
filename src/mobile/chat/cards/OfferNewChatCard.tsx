import { MessageSquarePlus } from 'lucide-react-native';

import { AppButton } from '../../components/AppButton';
import { useNewChat } from '../newChat';

import type { OfferNewChatOutcome } from '../../../../convex/lib/types';
import type { ToolCardProps } from '../../types';

export const OfferNewChatCard = ({ output }: ToolCardProps<OfferNewChatOutcome>) => {
  const { askInNewChat, isStarting } = useNewChat();
  if (output?.kind !== 'offered') return null;
  return (
    <AppButton
      label="Ask in a new chat"
      icon={MessageSquarePlus}
      isDisabled={isStarting}
      onPress={() => void askInNewChat(output.question)}
    />
  );
};
