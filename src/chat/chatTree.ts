import type { ChatListRow } from '../../convex/lib/types';

function readListedParentId(row: ChatListRow, listedIds: ReadonlySet<string>): string | null {
  const parentChatId = row.parentChatId ? String(row.parentChatId) : null;
  return parentChatId && listedIds.has(parentChatId) ? parentChatId : null;
}

function sortNewestFirst(rows: ChatListRow[]): ChatListRow[] {
  return [...rows].sort((left, right) => right.updatedAt - left.updatedAt);
}

export function groupSubCourses(rows: ChatListRow[]): Map<string, ChatListRow[]> {
  const listedIds = new Set(rows.map((row) => String(row.id)));
  const subCoursesByParent = new Map<string, ChatListRow[]>();
  for (const row of rows) {
    const parentChatId = readListedParentId(row, listedIds);
    if (!parentChatId) continue;
    subCoursesByParent.set(parentChatId, [...(subCoursesByParent.get(parentChatId) ?? []), row]);
  }
  for (const [parentChatId, subCourses] of subCoursesByParent) {
    subCoursesByParent.set(parentChatId, sortNewestFirst(subCourses));
  }
  return subCoursesByParent;
}

export function listTopLevelRows(
  rows: ChatListRow[],
  subCoursesByParent: ReadonlyMap<string, ChatListRow[]>
): ChatListRow[] {
  const nestedIds = new Set([...subCoursesByParent.values()].flat().map((row) => String(row.id)));
  return rows.filter((row) => !nestedIds.has(String(row.id)));
}

export function arrangeChatTree(rows: ChatListRow[]): ChatListRow[] {
  const subCoursesByParent = groupSubCourses(rows);
  return listTopLevelRows(rows, subCoursesByParent).flatMap((row) => [
    row,
    ...(subCoursesByParent.get(String(row.id)) ?? [])
  ]);
}

export function readListedParent(
  row: ChatListRow | undefined,
  rowsByID: ReadonlyMap<string, ChatListRow>
): ChatListRow | undefined {
  return row?.parentChatId ? rowsByID.get(String(row.parentChatId)) : undefined;
}
