import { z } from 'zod';

import { UPLOAD_FAILED_MESSAGE } from './chatImages';

import type { ImageUploadRequest } from '../types';

const uploadResponseSchema = z.object({ storageId: z.string() });

function readStorageId(responseText: string): string {
  const parsed = uploadResponseSchema.safeParse(JSON.parse(responseText));
  if (!parsed.success) throw new Error(UPLOAD_FAILED_MESSAGE);
  return parsed.data.storageId;
}

export function sendUpload({ uploadURL, blob, signal, onProgress }: ImageUploadRequest): Promise<string> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', uploadURL);
    request.setRequestHeader('Content-Type', blob.type);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    request.onload = () => {
      if (request.status < 200 || request.status >= 300) return reject(new Error(UPLOAD_FAILED_MESSAGE));
      try {
        resolve(readStorageId(request.responseText));
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    };
    request.onerror = () => reject(new Error(UPLOAD_FAILED_MESSAGE));
    request.onabort = () => reject(new Error(UPLOAD_FAILED_MESSAGE));
    signal.addEventListener('abort', () => request.abort(), { once: true });
    request.send(blob);
  });
}

export async function* streamUpload(
  uploadURL: string,
  blob: Blob,
  signal: AbortSignal
): AsyncGenerator<number, string> {
  let fraction = 0;
  let isSettled = false;
  let wake = () => {};
  const upload = sendUpload({
    uploadURL,
    blob,
    signal,
    onProgress: (next) => {
      fraction = next;
      wake();
    }
  });
  const settle = () => {
    isSettled = true;
    wake();
  };
  upload.then(settle, settle);
  while (!isSettled) {
    await new Promise<void>((resolve) => {
      wake = resolve;
    });
    if (!isSettled) yield fraction;
  }
  return upload;
}
