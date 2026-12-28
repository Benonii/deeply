import { useState } from 'react';
import { useNavigate } from '@farm.js/native';
import { useMutation, useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { readEditChange, readEditPlace, readEditSummary } from '../../../chat/courseEdits';
import { AppButton } from '../../components/AppButton';
import { BulletList } from '../../components/BulletList';
import { Card } from '../../components/Card';
import { RichText } from '../../components/RichText';
import { useShownChat } from '../chatContext';
import { CardKicker } from './CardKicker';
import { CardNote } from './CardNote';

import type {
  CourseEditView,
  LegacySavedEditOutcome,
  SavedEditOutcome,
  StoredCourseEditOutcome,
  UndoEditResult
} from '../../../../convex/edits/types';
import type { ToolCardProps } from '../../types';

const OFFLINE_MESSAGE = "Couldn't undo it. Check your connection and try again.";

const EditUndo = ({ editId }: { editId: string }) => {
  const view = useQuery(anyApi.edits.rows.read, { editId }) as CourseEditView | null | undefined;
  const undoEdit = useMutation(anyApi.edits.rows.undo);
  const [isUndoing, setIsUndoing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (!view) return null;
  if (view.status === 'undone') return <CardNote text="Undone. The course is back to how it was." />;
  const blockedNote = view.undo.kind === 'blocked' ? view.undo.note : null;
  const note = problem ?? blockedNote;
  const undo = async () => {
    setIsUndoing(true);
    setProblem(null);
    try {
      const undoResult = (await undoEdit({ editId })) as UndoEditResult;
      if (undoResult.kind === 'refused') setProblem(undoResult.note);
    } catch {
      setProblem(OFFLINE_MESSAGE);
    } finally {
      setIsUndoing(false);
    }
  };
  return (
    <>
      <AppButton
        label={isUndoing ? 'Undoing' : 'Undo'}
        isDisabled={isUndoing || blockedNote !== null}
        onPress={() => void undo()}
      />
      {!!note && <CardNote text={note} />}
    </>
  );
};

const SavedEdit = ({ outcome }: { outcome: SavedEditOutcome | LegacySavedEditOutcome }) => {
  const navigate = useNavigate();
  const { row } = useShownChat();
  const place = readEditPlace(outcome);
  const slug = row?.course?.kind === 'generated' ? row.courseId : null;
  return (
    <Card>
      <CardKicker text={`Course edited: ${readEditChange(outcome).where}`} />
      <RichText text={readEditSummary(outcome)} />
      <CardNote text={outcome.reason} />
      {!!slug && !!place?.moduleId && (
        <AppButton label="View in course" onPress={() => navigate(`/g/${slug}/m/${place.moduleId}`)} />
      )}
      <EditUndo editId={outcome.editId} />
    </Card>
  );
};

export const CourseEditCard = ({ output }: ToolCardProps<StoredCourseEditOutcome>) => {
  if (!output) return <CardNote text="Checking the edit" />;
  if (output.kind !== 'refused') return <SavedEdit outcome={output} />;
  if (output.notes.length === 0) return null;
  return (
    <Card>
      <CardKicker text="Edit not saved. The checks found:" />
      <BulletList entries={output.notes} firstNumber={null} />
    </Card>
  );
};
