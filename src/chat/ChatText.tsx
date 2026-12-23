import { useMessagePartText, useSmooth } from '@assistant-ui/react';

import { Markdown } from '../engine/md';
import { trimPartialMarkdown } from '../engine/partialMarkdown';
import { stripCitationMarkers } from './citationMarkers';

export const ChatText = () => {
  const { text, status } = useSmooth(useMessagePartText());
  const cleanText = stripCitationMarkers(text);
  const shownText = status.type === 'running' ? trimPartialMarkdown(cleanText) : cleanText;
  return (
    <div className="chat-text">
      <Markdown text={shownText} />
    </div>
  );
};
