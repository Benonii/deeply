import { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import type { CourseEditView, UndoEditResult } from '../../convex/edits/types';

const OFFLINE_MESSAGE = "Couldn't undo it. Check your connection and try again.";

interface CourseEditUndoProps {
  editId: string;
}

export const CourseEditUndo = ({ editId }: CourseEditUndoProps) => {
  const view = useQuery(anyApi.edits.rows.read, { editId }) as CourseEditView | null | undefined;
  const undoEdit = useMutation(anyApi.edits.rows.undo);
  const [isUndoing, setIsUndoing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (!view) return null;
  if (view.status === 'undone') return <p className="cedit-status">Undone. The course is back to how it was.</p>;
  const blockedNote = view.undo.kind === 'blocked' ? view.undo.note : null;
  const undo = async () => {
    setIsUndoing(true);
    setProblem(null);
    try {
      const undoResult = (await undoEdit({ editId })) as UndoEditResult;
      if (undoResult.kind === 'refused') setProblem(undoResult.note);
    } catch (caughtError) {
      console.error(caughtError instanceof Error ? caughtError.message : String(caughtError));
      setProblem(OFFLINE_MESSAGE);
    } finally {
      setIsUndoing(false);
    }
  };
  return (
    <div className="cedit-actions">
      <button
        type="button"
        className="btn ghost cedit-undo"
        onClick={undo}
        disabled={isUndoing || blockedNote !== null}
      >
        {isUndoing ? 'Undoing…' : 'Undo'}
      </button>
      {(problem ?? blockedNote) && <span className="cedit-status">{problem ?? blockedNote}</span>}
    </div>
  );
};
