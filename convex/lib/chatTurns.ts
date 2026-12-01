import type { ChatTailRow } from './types';

const UNANSWERED_TURN_MAX_ROWS = 2;

function isRowOf(row: ChatTailRow, messageId: string): boolean {
  return row.id === messageId || row.clientMessageId === messageId;
}

function isOneUnansweredTurn(rows: ChatTailRow[]): boolean {
  if (rows.length === 0 || rows.length > UNANSWERED_TURN_MAX_ROWS) return false;
  return rows[0]?.role === 'user' && rows.slice(1).every((row) => row.role === 'assistant');
}

export function readWithdrawnTail<Row extends ChatTailRow>(rows: Row[], parentMessageId: string | null): Row[] {
  const parentIndex = parentMessageId === null ? -1 : rows.findIndex((row) => isRowOf(row, parentMessageId));
  if (parentMessageId !== null && parentIndex === -1) return [];
  const tail = rows.slice(parentIndex + 1);
  return isOneUnansweredTurn(tail) ? tail : [];
}
