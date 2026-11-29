import { useMessagePartText, useSmooth } from '@assistant-ui/react';

import { Markdown } from '../engine/md';
import { trimPartialMarkdown } from '../engine/partialMarkdown';

export const ChatText = () => {
  const { text, status } = useSmooth(useMessagePartText());
  const shownText = status.type === 'running' ? trimPartialMarkdown(text) : text;
  return (
    <div className="chat-text">
      <Markdown text={shownText} />
    </div>
  );
};
