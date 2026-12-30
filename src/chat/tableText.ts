import { stripCitationMarkers } from './citationMarkers';
import { stripDrawingMarks } from './drawingMarks';

import type { ChatTable, ChatTableCell } from '../../convex/lib/types';

const stripCell = (cell: ChatTableCell) => (typeof cell === 'string' ? stripCitationMarkers(cell) : cell);

export function stripTableMarkers(table: ChatTable): ChatTable {
  return {
    title: table.title && stripDrawingMarks(table.title),
    caption: table.caption && stripDrawingMarks(table.caption),
    columns: table.columns.map(stripCitationMarkers),
    rows: table.rows.map((row) => row.map(stripCell))
  };
}
