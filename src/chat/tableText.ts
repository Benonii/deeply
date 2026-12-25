import { stripCitationMarkers } from './citationMarkers';

import type { ChatTable, ChatTableCell } from '../../convex/lib/types';

const stripCell = (cell: ChatTableCell) => (typeof cell === 'string' ? stripCitationMarkers(cell) : cell);

export function stripTableMarkers(table: ChatTable): ChatTable {
  return {
    title: table.title && stripCitationMarkers(table.title),
    caption: table.caption && stripCitationMarkers(table.caption),
    columns: table.columns.map(stripCitationMarkers),
    rows: table.rows.map((row) => row.map(stripCell))
  };
}
