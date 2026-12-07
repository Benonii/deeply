import { useState } from 'react';

import { openSignIn } from '../account';
import { ChatWelcome } from './ChatWelcome';
import { PaneIcon } from './PaneIcon';
import { saveSignedOutDraft } from './signedOutDraft';

import type { FormEvent, KeyboardEvent } from 'react';

const SIGN_IN_REASON = 'Sign in to ask for a course.';

export const SignedOutChat = () => {
  const [draftText, setDraftText] = useState('');

  const askToSignIn = (event?: FormEvent) => {
    event?.preventDefault();
    saveSignedOutDraft(draftText);
    openSignIn(SIGN_IN_REASON);
  };

  const sendOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) askToSignIn(event);
  };

  return (
    <div className="chat">
      <div className="chat-viewport">
        <div className="chat-column">
          <ChatWelcome />
        </div>
      </div>
      <div className="chat-dock">
        <div className="chat-column">
          <form className="chat-composer" onSubmit={askToSignIn}>
            <div className="chat-composer-box">
              <div className="chat-input-field">
                <textarea
                  className="chat-input chat-signed-out-input"
                  rows={1}
                  value={draftText}
                  onChange={(event) => setDraftText(event.target.value)}
                  onKeyDown={sendOnEnter}
                  placeholder="Ask for a course on anything…"
                  aria-label="Ask for a course"
                />
              </div>
              <button className="btn primary chat-send" type="submit" aria-label="Send" title="Send">
                <PaneIcon name="send" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
