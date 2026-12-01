import { useEffect, useId, useRef } from 'react';

import { readDeleteWarning, readSubCourseChoiceLabels } from './chatDelete';
import { useRemoveChat } from './chatHooks';

import type { KeyboardEvent } from 'react';
import type { ChatCourseKind } from '../../convex/lib/types';

interface ChatDeleteDialogProps {
  chatId: string;
  title: string;
  subCourseCount: number;
  courseKind: ChatCourseKind | null;
  onClose: () => void;
}

export const ChatDeleteDialog = ({ chatId, title, subCourseCount, courseKind, onClose }: ChatDeleteDialogProps) => {
  const dialogReference = useRef<HTMLDialogElement>(null);
  const titleID = useId();
  const cancelReference = useRef<HTMLButtonElement>(null);
  const close = () => dialogReference.current?.close();
  const { step, isRemoving, problem, remove } = useRemoveChat(chatId, subCourseCount, close);
  const choiceLabels = step.kind === 'choose' ? readSubCourseChoiceLabels(step.subCourseCount) : null;

  useEffect(() => {
    dialogReference.current?.showModal();
    cancelReference.current?.focus();
  }, []);

  const keepEscapeInside = (event: KeyboardEvent) => {
    if (event.key === 'Escape') event.stopPropagation();
  };

  return (
    <dialog
      ref={dialogReference}
      className="chat-delete"
      aria-labelledby={titleID}
      onClose={onClose}
      onKeyDown={keepEscapeInside}
    >
      <h2 className="chat-delete-title" id={titleID}>
        Delete “{title}”?
      </h2>
      <p className="chat-delete-text">{readDeleteWarning(courseKind)}</p>
      {choiceLabels && <p className="chat-delete-text">{choiceLabels.question}</p>}
      {problem && (
        <p className="chat-delete-problem" role="alert">
          {problem}
        </p>
      )}
      <div className="chat-delete-actions">
        {choiceLabels ? (
          <>
            <button
              className="chat-delete-button is-danger"
              type="button"
              disabled={isRemoving}
              onClick={() => remove('delete')}
            >
              {choiceLabels.deleteLabel}
            </button>
            <button
              className="chat-delete-button"
              type="button"
              disabled={isRemoving}
              onClick={() => remove('moveToTop')}
            >
              {choiceLabels.keepLabel}
            </button>
          </>
        ) : (
          <button className="chat-delete-button is-danger" type="button" disabled={isRemoving} onClick={() => remove()}>
            Delete chat
          </button>
        )}
        <button className="chat-delete-button is-quiet" type="button" onClick={close} ref={cancelReference}>
          Cancel
        </button>
      </div>
    </dialog>
  );
};
