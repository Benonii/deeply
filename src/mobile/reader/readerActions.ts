import { createContext, useContext } from 'react';

interface ReaderActions {
  answerInChat: (subjectId: string) => void;
}

export const ReaderActionsContext = createContext<ReaderActions>({ answerInChat: () => {} });

export function useReaderActions() {
  return useContext(ReaderActionsContext);
}
