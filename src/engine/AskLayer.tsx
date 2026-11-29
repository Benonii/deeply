import { useProseSelection } from './ask';
import { AskChip } from './AskChip';
import { useLearningHost } from './learningHost';

import type { RefObject } from 'react';

interface AskLayerProps {
  proseReference: RefObject<HTMLElement | null>;
}

export const AskLayer = ({ proseReference }: AskLayerProps) => {
  const host = useLearningHost();
  const selection = useProseSelection(proseReference);
  if (!host || !selection) return null;
  return <AskChip selection={selection} onOpen={() => host.askInChat(selection)} />;
};
