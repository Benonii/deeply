import { ConvexError } from 'convex/values';
import { anyApi } from 'convex/server';

import { PDF_MEDIA_TYPE, PDF_TEXT_MEDIA_TYPE } from '../../convex/pdf/limits';
import { sendUpload } from '../chat/imageUpload';

import type { ConvexReactClient } from 'convex/react';
import type { Id } from '../../convex/_generated/dataModel';
import type { PDFSending, PreparedPages, SentPages } from './types';

const UPLOAD_PROBLEM = 'The pages did not upload. Check your connection and try again.';

export function readSendingProblem(error: unknown): string {
  return error instanceof ConvexError && typeof error.data === 'string' ? error.data : UPLOAD_PROBLEM;
}

async function sendFile(
  client: ConvexReactClient,
  blob: Blob,
  { signal, onProgress }: PDFSending
): Promise<Id<'_storage'>> {
  const uploadURL: string = await client.mutation(anyApi.pdf.uploads.generateUploadUrl, {});
  const storageId = (await sendUpload({ uploadURL, blob, signal, onProgress })) as Id<'_storage'>;
  await client.mutation(anyApi.pdf.uploads.register, { storageId });
  return storageId;
}

function trackProgress(blobs: Blob[], onProgress: (fraction: number) => void) {
  const totalBytes = blobs.reduce((sum, blob) => sum + blob.size, 0);
  const sentBytes = blobs.map(() => 0);
  return (blobIndex: number, fraction: number) => {
    sentBytes[blobIndex] = blobs[blobIndex].size * fraction;
    onProgress(sentBytes.reduce((sum, bytes) => sum + bytes, 0) / totalBytes);
  };
}

export async function sendPages(
  client: ConvexReactClient,
  { text, slices }: Extract<PreparedPages, { kind: 'prepared' }>,
  { signal, onProgress }: PDFSending
): Promise<SentPages> {
  const textBlob = new Blob([JSON.stringify(text)], { type: PDF_TEXT_MEDIA_TYPE });
  const sliceBlobs = slices.map(({ bytes }) => new Blob([bytes], { type: PDF_MEDIA_TYPE }));
  const blobs = [textBlob, ...sliceBlobs];
  const saveProgress = trackProgress(blobs, onProgress);
  const [textStorageId, ...sliceStorageIDs] = await Promise.all(
    blobs.map((blob, blobIndex) =>
      sendFile(client, blob, { signal, onProgress: (fraction) => saveProgress(blobIndex, fraction) })
    )
  );
  return {
    textStorageId,
    slices: slices.map(({ firstPage, lastPage }, sliceIndex) => ({
      storageId: sliceStorageIDs[sliceIndex],
      firstPage,
      lastPage
    }))
  };
}
