import type { OutlineEntry, PDFChapter } from './types';

function findLastPage(entry: OutlineEntry, next: OutlineEntry | undefined, pageCount: number): number {
  if (!next) return pageCount;
  return Math.max(entry.pageNumber, next.startsAtTop ? next.pageNumber - 1 : next.pageNumber);
}

export function buildChapters(entries: OutlineEntry[], pageCount: number): PDFChapter[] {
  const ordered = [...entries].sort((first, second) => first.pageNumber - second.pageNumber);
  return ordered.map((entry, index) => ({
    title: entry.title,
    firstPage: entry.pageNumber,
    lastPage: findLastPage(entry, ordered[index + 1], pageCount)
  }));
}
