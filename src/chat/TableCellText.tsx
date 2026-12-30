import { MISSING_CELL_TEXT } from '../../convex/chat/diagram';
import { Inline } from '../engine/md';

import type { TableCellTextProps } from '../types';

export const TableCellText = ({ text }: TableCellTextProps) =>
  text === null ? <span className="chat-table-missing">{MISSING_CELL_TEXT}</span> : <Inline text={text} />;
