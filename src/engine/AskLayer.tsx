import { useProseSelection } from './ask';
import { AskChip } from './AskChip';
import { useLearningHost } from './learningHost';

import type { RefObject } from 'react';
import type { AskSelection } from '../types';

interface AskLayerProps {
  proseReference: RefObject<HTMLElement | null>;
  onAsk?: ((selection: AskSelection) => void) | null;
}

export const AskLayer = ({ proseReference, onAsk }: AskLayerProps) => {
  const host = useLearningHost();
  const selection = useProseSelection(proseReference);
  const askInChat = onAsk ?? host?.askInChat;
  const goDeeper = onAsk ? undefined : host?.goDeeper;
  if (!askInChat || !selection) return null;
  return (
    <AskChip
      selection={selection}
      onOpen={() => askInChat(selection)}
      onGoDeeper={goDeeper ? () => goDeeper(selection) : null}
    />
  );
};
