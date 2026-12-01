import { useEffect, useRef, useState } from 'react';
import { useAui } from '@assistant-ui/react';

import { addQuoteToComposer } from './chatQuotes';
import { PaneIcon } from './PaneIcon';
import { focusChatComposer } from './paneDom';
import { isCardDocked } from './replySelection';

import type { KeyboardEvent } from 'react';
import type { ReplySelection } from '../types';

interface QuoteReplyFormProps {
  selection: ReplySelection;
  onDone: () => void;
}

export const QuoteReplyForm = ({ selection, onDone }: QuoteReplyFormProps) => {
  const aui = useAui();
  const [note, setNote] = useState('');
  const inputReference = useRef<HTMLTextAreaElement>(null);
  useEffect(() => inputReference.current?.focus({ preventScroll: true }), []);
  const addQuote = async () => {
    const quote = { text: selection.text, note, origin: 'reply' as const, messageId: selection.messageId };
    const isAdded = await addQuoteToComposer(aui.thread().composer(), quote);
    if (!isAdded) return;
    onDone();
    if (!isCardDocked()) focusChatComposer();
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void addQuote();
  };
  return (
    <>
      <p className="chat-selection-quote">{selection.text}</p>
      <div className="chat-selection-reply">
        <textarea
          ref={inputReference}
          className="chat-selection-input"
          rows={1}
          value={note}
          placeholder="Write a reply"
          aria-label="Your reply to the selected text"
          onChange={(event) => setNote(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button type="button" className="chat-selection-add" onClick={() => void addQuote()}>
          <PaneIcon name="reply" />
          <span>Add</span>
        </button>
      </div>
      <p className="chat-selection-hint">Enter adds it to your message. Quote more, then send.</p>
    </>
  );
};
