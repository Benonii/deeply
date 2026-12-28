import { useState } from 'react';

import { readDeleteWarning, readSubCourseChoiceLabels } from '../../chat/chatDelete';
import { AppButton } from '../components/AppButton';
import { AppField } from '../components/AppField';
import { AppSheet } from '../components/AppSheet';
import { CardNote } from '../chat/cards/CardNote';
import { useChatRemoval, useChatRename } from './chatActionHooks';

import type { ChatListRow } from '../../../convex/lib/types';

interface ChatActionsProps {
  row: ChatListRow;
  subCourseCount: number;
  onClose: () => void;
}

const DeleteChoices = ({ row, subCourseCount, onClose }: ChatActionsProps) => {
  const { step, isRemoving, problem, remove } = useChatRemoval(String(row.id), subCourseCount, onClose);
  const labels = step.kind === 'choose' ? readSubCourseChoiceLabels(step.subCourseCount) : null;
  return (
    <>
      <CardNote text={readDeleteWarning(row.course?.kind ?? null)} />
      {labels && <CardNote text={labels.question} />}
      {!!problem && <CardNote isProblem text={problem} />}
      {labels ? (
        <>
          <AppButton label={labels.deleteLabel} isDisabled={isRemoving} onPress={() => void remove('delete')} />
          <AppButton label={labels.keepLabel} isDisabled={isRemoving} onPress={() => void remove('moveToTop')} />
        </>
      ) : (
        <AppButton label="Delete chat" isDisabled={isRemoving} onPress={() => void remove()} />
      )}
      <AppButton label="Cancel" onPress={onClose} />
    </>
  );
};

export const ChatActions = ({ row, subCourseCount, onClose }: ChatActionsProps) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const [name, setName] = useState(row.title);
  const { isSaving, problem, rename } = useChatRename(String(row.id), row.title, onClose);
  if (isDeleting)
    return (
      <AppSheet title={`Delete “${row.title}”?`} onClose={onClose}>
        <DeleteChoices row={row} subCourseCount={subCourseCount} onClose={onClose} />
      </AppSheet>
    );
  return (
    <AppSheet title="Chat name" onClose={onClose}>
      <AppField
        label="Chat name"
        value={name}
        returnKeyType="done"
        onChangeText={setName}
        onSubmitEditing={() => void rename(name)}
      />
      {!!problem && <CardNote isProblem text={problem} />}
      <AppButton isPrimary label="Save name" isDisabled={isSaving} onPress={() => void rename(name)} />
      <AppButton label="Delete chat" onPress={() => setIsDeleting(true)} />
    </AppSheet>
  );
};
