import { GlassLayer } from '../engine/GlassLayer';
import { Inline } from '../engine/md';

import type { ToolCallMessagePartProps } from '@assistant-ui/react';
import type { ExplainBackPrompt } from '../../convex/lib/types';

export const ExplainBackPromptCard = ({ result }: ToolCallMessagePartProps<unknown, ExplainBackPrompt>) => {
  if (!result) return null;
  return (
    <article className="lcard glass-surface" aria-label="Explain it back">
      <GlassLayer />
      <span className="lcard-kicker">Explain it back · Module {result.moduleNumber}</span>
      <p className="lcard-lede">
        <Inline text={result.prompt} />
      </p>
      <p className="lcard-hint">Write your answer in the box below, the way you would say it out loud.</p>
    </article>
  );
};
