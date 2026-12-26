import type { PageRange } from './types';

export function splitPageRange({ firstPage, lastPage }: PageRange, pagesPerPart: number): PageRange[] {
  const partCount = Math.ceil((lastPage - firstPage + 1) / pagesPerPart);
  return Array.from({ length: partCount }, (_, index) => {
    const partStart = firstPage + index * pagesPerPart;
    return { firstPage: partStart, lastPage: Math.min(lastPage, partStart + pagesPerPart - 1) };
  });
}

export function halvePageRange(range: PageRange): PageRange[] {
  return splitPageRange(range, Math.ceil((range.lastPage - range.firstPage + 1) / 2));
}

export function readPageRangeProblem(range: PageRange, pageCount: number, pageLimit: number): string | null {
  const isWhole = Number.isInteger(range.firstPage) && Number.isInteger(range.lastPage);
  if (!isWhole || range.firstPage < 1 || range.lastPage > pageCount) return `Choose pages between 1 and ${pageCount}.`;
  if (range.firstPage > range.lastPage) return 'The first page must come before the last page.';
  const chosenCount = range.lastPage - range.firstPage + 1;
  if (chosenCount > pageLimit)
    return `That is ${chosenCount} pages. A course can use up to ${pageLimit}, so pick a chapter or a shorter range.`;
  return null;
}
