import { useCallback, useState } from 'react';

import { ChatSelectionCard } from './ChatSelectionCard';
import { ChatSelectionToolbar } from './ChatSelectionToolbar';
import { highlightQuotedRange } from './replySelection';
import { buildSelectionProposal } from './subCourseProposal';
import { openSubCourseConfirm } from './subCourseStore';
import { usePaneReading } from './turnStore';

import type { ShellCourse } from '../platform/model';
import type { ReplySelection, SelectionCard, SelectionCardMode } from '../types';

interface ChatSelectionProps {
  chatId: string | undefined;
  course: ShellCourse | null;
}

export const ChatSelection = ({ chatId, course }: ChatSelectionProps) => {
  const reading = usePaneReading(chatId);
  const [card, setCard] = useState<SelectionCard | null>(null);
  const openCard = useCallback((next: SelectionCard) => {
    highlightQuotedRange(next.selection.range);
    window.getSelection()?.removeAllRanges();
    setCard(next);
  }, []);
  const closeCard = useCallback(() => {
    highlightQuotedRange(null);
    setCard(null);
  }, []);
  const changeMode = useCallback(
    (mode: SelectionCardMode) => setCard((current) => (current ? { ...current, mode } : current)),
    []
  );
  const position = reading?.position ?? null;
  const goDeeper = useCallback(
    (selection: ReplySelection) => {
      const proposal = course && chatId ? buildSelectionProposal(course, position, selection.text) : null;
      window.getSelection()?.removeAllRanges();
      if (proposal && chatId) openSubCourseConfirm({ chatId, proposal });
    },
    [chatId, course, position]
  );
  return (
    <>
      <ChatSelectionToolbar onOpen={openCard} onGoDeeper={course && chatId ? goDeeper : null} />
      {card && <ChatSelectionCard card={card} onClose={closeCard} onModeChange={changeMode} />}
    </>
  );
};
