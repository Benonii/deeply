import { useEffect, useId, useRef } from 'react';

import { useModalDialog } from '../lib/useModalDialog';
import { readDeleteWarning, readSubCourseChoiceLabels } from './chatDelete';
import { useRemoveChat } from './chatHooks';

import type { ChatCourseKind } from '../../convex/lib/types';

interface ChatDeleteDialogProps {
  chatId: string;
  title: string;
  subCourseCount: number;
  courseKind: ChatCourseKind | null;
  onClose: () => void;
}

export const ChatDeleteDialog = ({ chatId, title, subCourseCount, courseKind, onClose }: ChatDeleteDialogProps) => {
  const { dialogReference, close, keepEscapeInside } = useModalDialog();
  const titleID = useId();
  const cancelReference = useRef<HTMLButtonElement>(null);
  const { step, isRemoving, problem, remove } = useRemoveChat(chatId, subCourseCount, close);
  const choiceLabels = step.kind === 'choose' ? readSubCourseChoiceLabels(step.subCourseCount) : null;

  useEffect(() => {
    cancelReference.current?.focus();
  }, []);

  return (
    <dialog
      ref={dialogReference}
      className="chat-dialog"
      aria-labelledby={titleID}
      onClose={onClose}
      onKeyDown={keepEscapeInside}
    >
      <h2 className="chat-dialog-title" id={titleID}>
        Delete “{title}”?
      </h2>
      <p className="chat-dialog-text">{readDeleteWarning(courseKind)}</p>
      {choiceLabels && <p className="chat-dialog-text">{choiceLabels.question}</p>}
      {problem && (
        <p className="chat-dialog-problem" role="alert">
          {problem}
        </p>
      )}
      <div className="chat-dialog-actions">
        {choiceLabels ? (
          <>
            <button
              className="chat-dialog-button is-danger"
              type="button"
              disabled={isRemoving}
              onClick={() => remove('delete')}
            >
              {choiceLabels.deleteLabel}
            </button>
            <button
              className="chat-dialog-button"
              type="button"
              disabled={isRemoving}
              onClick={() => remove('moveToTop')}
            >
              {choiceLabels.keepLabel}
            </button>
          </>
        ) : (
          <button className="chat-dialog-button is-danger" type="button" disabled={isRemoving} onClick={() => remove()}>
            Delete chat
          </button>
        )}
        <button className="chat-dialog-button is-quiet" type="button" onClick={close} ref={cancelReference}>
          Cancel
        </button>
      </div>
    </dialog>
  );
};
