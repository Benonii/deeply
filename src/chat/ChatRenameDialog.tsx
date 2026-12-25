import { useEffect, useId, useRef, useState } from 'react';

import { CHAT_TITLE_MAX_LENGTH } from '../../convex/lib/chats';
import { useModalDialog } from '../lib/useModalDialog';
import { useRenameChat } from './chatHooks';

import type { FormEvent } from 'react';

interface ChatRenameDialogProps {
  chatId: string;
  title: string;
  onClose: () => void;
}

export const ChatRenameDialog = ({ chatId, title, onClose }: ChatRenameDialogProps) => {
  const { dialogReference, close, keepEscapeInside } = useModalDialog();
  const headingID = useId();
  const problemID = useId();
  const fieldReference = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(title);
  const { isSaving, problem, clearProblem, rename } = useRenameChat(chatId, title, close);

  useEffect(() => {
    fieldReference.current?.focus();
    fieldReference.current?.select();
  }, []);

  const save = (event: FormEvent) => {
    event.preventDefault();
    void rename(name);
  };

  return (
    <dialog
      ref={dialogReference}
      className="chat-dialog"
      aria-labelledby={headingID}
      onClose={onClose}
      onKeyDown={keepEscapeInside}
    >
      <form onSubmit={save}>
        <h2 className="chat-dialog-title" id={headingID}>
          Rename chat
        </h2>
        <input
          ref={fieldReference}
          className="chat-dialog-field"
          type="text"
          aria-label="Chat name"
          aria-invalid={problem !== null}
          aria-describedby={problem ? problemID : undefined}
          autoComplete="off"
          enterKeyHint="done"
          maxLength={CHAT_TITLE_MAX_LENGTH}
          readOnly={isSaving}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            clearProblem();
          }}
        />
        {problem && (
          <p className="chat-dialog-problem" id={problemID} role="alert">
            {problem}
          </p>
        )}
        <div className="chat-dialog-actions">
          <button className="chat-dialog-button is-primary" type="submit" disabled={isSaving}>
            {isSaving ? 'Saving…' : 'Save'}
          </button>
          <button className="chat-dialog-button is-quiet" type="button" onClick={close}>
            {isSaving ? 'Close' : 'Cancel'}
          </button>
        </div>
      </form>
    </dialog>
  );
};
