import { useCallback, useEffect, useRef, useState } from 'react';

import { useSelectionHold } from '../lib/selectionHoldHooks';
import { ChatSelectionCard } from './ChatSelectionCard';
import { ChatSelectionToolbar } from './ChatSelectionToolbar';
import { highlightQuotedRange, readReplySelection } from './replySelection';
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
  const toolbarReference = useRef<HTMLDivElement>(null);
  const held = useSelectionHold(readReplySelection, toolbarReference);
  const { clear } = held;
  const [card, setCard] = useState<SelectionCard | null>(null);
  useEffect(() => {
    if (!card) highlightQuotedRange(held.hasLostNativeSelection ? (held.selection?.range ?? null) : null);
  }, [card, held.selection, held.hasLostNativeSelection]);
  const openCard = useCallback(
    (next: SelectionCard) => {
      highlightQuotedRange(next.selection.range);
      window.getSelection()?.removeAllRanges();
      clear();
      setCard(next);
    },
    [clear]
  );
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
      clear();
      if (proposal && chatId) openSubCourseConfirm({ chatId, proposal });
    },
    [chatId, course, position, clear]
  );
  return (
    <>
      {held.selection && !card && (
        <ChatSelectionToolbar
          selection={held.selection}
          toolbarReference={toolbarReference}
          onOpen={openCard}
          onGoDeeper={course && chatId ? goDeeper : null}
        />
      )}
      {card && <ChatSelectionCard card={card} onClose={closeCard} onModeChange={changeMode} />}
    </>
  );
};
