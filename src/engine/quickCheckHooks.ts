import { useCallback, useState } from 'react';

import { useLesson } from './lesson';
import { readQuickCheckID } from './quickCheckIDs';

import type { QuickCheckAnswerInput } from '../types';

export function useQuickCheckAnswer({ checkId, question, optionCount }: QuickCheckAnswerInput) {
  const { courseId, moduleId, quickCheckAnswers, saveQuickCheckAnswer } = useLesson();
  const savedCheckID = checkId ?? readQuickCheckID(moduleId, question);
  const savedChoice = quickCheckAnswers.get(savedCheckID)?.choice;
  const [localPick, setLocalPick] = useState<number | null | undefined>(undefined);
  const restoredPick = savedChoice !== undefined && savedChoice < optionCount ? savedChoice : null;
  const pick = localPick === undefined ? restoredPick : localPick;
  const choose = useCallback(
    (choice: number, isCorrect: boolean) => {
      setLocalPick(choice);
      if (courseId) saveQuickCheckAnswer({ checkId: savedCheckID, choice, isCorrect });
    },
    [courseId, saveQuickCheckAnswer, savedCheckID]
  );
  const clear = useCallback(() => setLocalPick(null), []);
  return { pick, choose, clear };
}
