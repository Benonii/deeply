import { v } from 'convex/values';

import { internal } from '../_generated/api';
import { internalAction } from '../_generated/server';
import { isFake } from '../generate/fake';
import { readStoredBlob, readStoredText, storeJSON } from './files';
import { readSlicePages } from './pageReadings';
import { transcribePDF } from './readerModel';

import type { ActionCtx } from '../_generated/server';
import type { PDFPageText, SliceReading, SliceWork } from './types';

const isReaderFake = () => isFake() || process.env.PDF_READER_FAKE === '1';

function copyOwnText(pages: PDFPageText[]): string {
  return pages.map(({ lines }, index) => [`=== PAGE ${index + 1} ===`, ...lines].join('\n')).join('\n');
}

async function readSliceFile(context: ActionCtx, work: SliceWork): Promise<SliceReading> {
  const { pages } = await readStoredText(context, work.textStorageId);
  const slicePages = pages.filter(({ pageNumber }) => pageNumber >= work.firstPage && pageNumber <= work.lastPage);
  if (isReaderFake()) return readSlicePages(slicePages, async () => copyOwnText(slicePages));
  const bytes = new Uint8Array(await (await readStoredBlob(context, work.storageId)).arrayBuffer());
  return readSlicePages(slicePages, (prompt) => transcribePDF(bytes, prompt));
}

export const readSlice = internalAction({
  args: { fileId: v.id('pdfFiles'), sliceIndex: v.number() },
  handler: async (context, { fileId, sliceIndex }): Promise<void> => {
    const work = await context.runMutation(internal.pdf.readingState.beginSlice, { fileId, sliceIndex });
    if (!work) return;
    try {
      const { pages, ...notes } = await readSliceFile(context, work);
      const readingStorageId = await storeJSON(context, pages);
      await context.runMutation(internal.pdf.readingState.saveSlice, { fileId, sliceIndex, readingStorageId, notes });
    } catch (error) {
      const problem = error instanceof Error ? error.message : String(error);
      await context.runMutation(internal.pdf.readingState.failSlice, { fileId, sliceIndex, problem });
    }
  }
});
