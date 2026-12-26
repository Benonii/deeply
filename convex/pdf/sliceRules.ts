import { PDF_PAGE_LIMIT, PDF_SLICE_MAX_BYTES, PDF_TOTAL_MAX_BYTES } from './limits';

import type { PDFSliceUpload } from './types';

const BROKEN_UPLOAD_PROBLEM = 'The pages did not upload completely. Choose the PDF again.';

export function readSlicesProblem(slices: PDFSliceUpload[], sizes: (number | null)[]): string | null {
  const isInOrder = slices.every(({ firstPage, lastPage }, index) => {
    const isWhole = Number.isInteger(firstPage) && Number.isInteger(lastPage) && firstPage >= 1;
    const follows = index === 0 || firstPage === slices[index - 1].lastPage + 1;
    return isWhole && follows && lastPage >= firstPage;
  });
  const isUploaded = sizes.every((size) => size !== null && size <= PDF_SLICE_MAX_BYTES);
  if (slices.length === 0 || !isInOrder || !isUploaded) return BROKEN_UPLOAD_PROBLEM;
  const pageCount = slices[slices.length - 1].lastPage - slices[0].firstPage + 1;
  if (pageCount > PDF_PAGE_LIMIT) return `A course can use up to ${PDF_PAGE_LIMIT} pages.`;
  const totalBytes = sizes.reduce<number>((sum, size) => sum + (size ?? 0), 0);
  return totalBytes > PDF_TOTAL_MAX_BYTES ? 'These pages are too large together. Choose fewer pages.' : null;
}
