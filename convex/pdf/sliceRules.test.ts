import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PDF_SLICE_MAX_BYTES } from './limits';
import { readSlicesProblem } from './sliceRules';

import type { PDFSliceUpload } from './types';

const buildSlice = (firstPage: number, lastPage: number): PDFSliceUpload => ({
  storageId: `file-${firstPage}` as PDFSliceUpload['storageId'],
  firstPage,
  lastPage
});

describe('readSlicesProblem', () => {
  it('accepts slices that follow each other, also from the middle of a book', () => {
    assert.equal(readSlicesProblem([buildSlice(41, 45), buildSlice(46, 48)], [1000, 1000]), null);
  });

  it('refuses gaps, missing uploads and slices that are too large', () => {
    const slices = [buildSlice(1, 5), buildSlice(6, 10)];
    assert.match(readSlicesProblem([buildSlice(1, 5), buildSlice(7, 10)], [1000, 1000]) ?? '', /did not upload/);
    assert.match(readSlicesProblem(slices, [1000, null]) ?? '', /did not upload/);
    assert.match(readSlicesProblem(slices, [1000, PDF_SLICE_MAX_BYTES + 1]) ?? '', /did not upload/);
    assert.match(readSlicesProblem([], []) ?? '', /did not upload/);
  });

  it('refuses more pages than a course can use', () => {
    assert.match(readSlicesProblem([buildSlice(1, 61)], [1000]) ?? '', /up to 60 pages/);
  });
});
