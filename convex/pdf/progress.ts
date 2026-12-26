import type { PDFReading, PDFSlice } from './types';

const countPages = (slices: PDFSlice[]) =>
  slices.reduce((count, { firstPage, lastPage }) => count + lastPage - firstPage + 1, 0);

export function readProgress(filename: string, slices: PDFSlice[]): PDFReading {
  const readSlices = slices.filter((slice) => slice.readingStorageId !== undefined);
  return { filename, pagesRead: countPages(readSlices), pageCount: countPages(slices) };
}
