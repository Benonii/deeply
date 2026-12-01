import { useRef } from 'react';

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
  const chipReference = useRef<HTMLDivElement>(null);
  const { selection, clear } = useProseSelection(proseReference, chipReference);
  const askInChat = onAsk ?? host?.askInChat;
  const goDeeper = onAsk ? undefined : host?.goDeeper;
  if (!askInChat || !selection) return null;
  const act = (action: (chosen: AskSelection) => void) => () => {
    clear();
    action(selection);
  };
  return (
    <AskChip
      selection={selection}
      chipReference={chipReference}
      onOpen={act(askInChat)}
      onGoDeeper={goDeeper ? act(goDeeper) : null}
    />
  );
};
