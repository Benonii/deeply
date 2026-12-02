import { ErrorBoundary } from '../platform/ErrorBoundary';

import type { ToolCallMessagePartComponent, ToolCallMessagePartProps } from '@assistant-ui/react';

const FAILED_STEP_NOTE = "This step didn't finish.";

const UNSHOWN_CARD_NOTE = "This card can't be shown.";

export function guardToolCard<Args, Result>(
  Card: ToolCallMessagePartComponent<Args, Result>,
  failedNote = FAILED_STEP_NOTE
) {
  const GuardedToolCard = (props: ToolCallMessagePartProps<Args, Result>) => {
    if (props.isError) return <p className="chat-tool-note">{failedNote}</p>;
    return (
      <ErrorBoundary fallback={<p className="chat-tool-note">{UNSHOWN_CARD_NOTE}</p>}>
        <Card {...props} />
      </ErrorBoundary>
    );
  };
  return GuardedToolCard;
}
