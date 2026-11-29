import { useState } from 'react';

import { useProseSelection } from './ask';
import { AskChip } from './AskChip';
import { AskPanel } from './AskPanel';
import { useLearningHost } from './learningHost';
import { useLesson } from './lesson';

import type { RefObject } from 'react';
import type { AskSelection } from '../types';

interface AskLayerProps {
  proseRef: RefObject<HTMLElement | null>;
  onSignIn: () => void;
}

export const AskLayer = ({ proseRef, onSignIn }: AskLayerProps) => {
  const { concepts } = useLesson();
  const host = useLearningHost();
  const selection = useProseSelection(proseRef);
  const [target, setTarget] = useState<AskSelection | null>(null);
  if (host && selection)
    return <AskChip selection={selection} label="Ask in chat" onOpen={() => host.askInChat(selection)} />;
  if (host || concepts.length === 0) return null;
  return (
    <>
      {selection && !target && <AskChip selection={selection} onOpen={() => setTarget(selection)} />}
      {target && <AskPanel selection={target} onClose={() => setTarget(null)} onSignIn={onSignIn} />}
    </>
  );
};
