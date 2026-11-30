import { ConvexError } from 'convex/values';
import { anyApi } from 'convex/server';

import { CHAT_IMAGE_LIMIT } from '../../convex/lib/chatImages';
import { CHAT_IMAGE_ACCEPT, IMAGE_LIMIT_MESSAGE, ORIGINAL_IMAGE_MAX_BYTES } from './chatImages';
import { ORIGINAL_SIZE_MESSAGE, readImageMetadata, readPreviewURL, renameForMediaType } from './chatImages';
import { UPLOAD_FAILED_MESSAGE } from './chatImages';
import { shrinkImage } from './imageShrink';
import { streamUpload } from './imageUpload';

import type { Attachment, AttachmentAdapter, PendingAttachment } from '@assistant-ui/react';
import type { ConvexReactClient } from 'convex/react';
import type { FunctionReference } from 'convex/server';
import type { ChatImageRegistration } from '../../convex/lib/types';
import type { ImageAttachmentQueue } from '../types';

const READY_STATUS = { type: 'requires-action', reason: 'composer-send' } as const;

function readUploadingStatus(progress: number) {
  return { type: 'running', reason: 'uploading', progress } as const;
}

function readErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function callImageMutation<Result>(
  client: ConvexReactClient,
  mutation: FunctionReference<'mutation'>,
  mutationArguments: Record<string, unknown>
): Promise<Result> {
  try {
    return await client.mutation(mutation, mutationArguments);
  } catch (error) {
    const isShownToPeople = error instanceof ConvexError && typeof error.data === 'string';
    throw new Error(isShownToPeople ? error.data : UPLOAD_FAILED_MESSAGE);
  }
}

function checkFile(file: File, activeAttachmentIDs: Set<string>) {
  if (activeAttachmentIDs.size >= CHAT_IMAGE_LIMIT) throw new Error(IMAGE_LIMIT_MESSAGE);
  if (file.size > ORIGINAL_IMAGE_MAX_BYTES) throw new Error(ORIGINAL_SIZE_MESSAGE);
}

async function prepareImage(id: string, file: File) {
  const shrunk = await shrinkImage(file);
  const name = renameForMediaType(file.name, shrunk.mediaType);
  const preview = { type: 'image', image: URL.createObjectURL(shrunk.blob), filename: name } as const;
  const attachment: PendingAttachment = {
    id,
    type: 'image',
    name,
    contentType: shrunk.mediaType,
    file,
    content: [preview],
    status: readUploadingStatus(0)
  };
  return { attachment, preview, shrunk };
}

async function* uploadImage(
  client: ConvexReactClient,
  { attachment, preview, shrunk }: Awaited<ReturnType<typeof prepareImage>>,
  signal: AbortSignal
): AsyncGenerator<PendingAttachment, void> {
  const uploadURL = await callImageMutation<string>(client, anyApi.chatImages.generateUploadUrl, {});
  const upload = streamUpload(uploadURL, shrunk.blob, signal);
  let step = await upload.next();
  while (!step.done) {
    yield { ...attachment, status: readUploadingStatus(step.value) };
    step = await upload.next();
  }
  const registration = await callImageMutation<ChatImageRegistration>(client, anyApi.chatImages.register, {
    storageId: step.value,
    filename: attachment.name,
    width: shrunk.width,
    height: shrunk.height
  });
  if (registration.kind === 'rejected') throw new Error(registration.message);
  const { imageId, width, height } = registration;
  const content = [{ ...preview, providerMetadata: { deeply: { imageId, width, height } } }];
  yield { ...attachment, content, status: READY_STATUS };
}

async function* addImage(
  client: ConvexReactClient,
  file: File,
  queue: ImageAttachmentQueue
): AsyncGenerator<PendingAttachment, void> {
  const { activeAttachmentIDs } = queue;
  checkFile(file, activeAttachmentIDs);
  const id = crypto.randomUUID();
  activeAttachmentIDs.add(id);
  const preparation = prepareImage(id, file);
  const preparationInOrder = queue.lastPreparation.then(() => preparation);
  queue.lastPreparation = preparationInOrder.catch(() => null);
  const prepared = await preparationInOrder.catch((error: unknown) => {
    activeAttachmentIDs.delete(id);
    throw error;
  });
  const controller = new AbortController();
  let latest = prepared.attachment;
  let isFinished = false;
  try {
    yield latest;
    const steps = uploadImage(client, prepared, controller.signal);
    for await (const step of steps) {
      latest = step;
      yield latest;
    }
    isFinished = true;
  } catch (error) {
    isFinished = true;
    yield { ...latest, status: { type: 'incomplete', reason: 'error', message: readErrorMessage(error) } };
  } finally {
    controller.abort();
    if (!isFinished) releaseUnfinished(client, latest, activeAttachmentIDs);
  }
}

function releaseUnfinished(client: ConvexReactClient, attachment: PendingAttachment, activeAttachmentIDs: Set<string>) {
  activeAttachmentIDs.delete(attachment.id);
  const imageId = readImageMetadata(attachment)?.imageId;
  if (imageId) void client.mutation(anyApi.chatImages.remove, { imageId });
}

async function removeImage(client: ConvexReactClient, attachment: Attachment): Promise<void> {
  const imageId = readImageMetadata(attachment)?.imageId;
  if (imageId) await client.mutation(anyApi.chatImages.remove, { imageId });
  const previewURL = readPreviewURL(attachment);
  if (previewURL) URL.revokeObjectURL(previewURL);
}

export function createImageAttachmentAdapter(client: ConvexReactClient): AttachmentAdapter {
  const queue: ImageAttachmentQueue = { activeAttachmentIDs: new Set(), lastPreparation: Promise.resolve() };
  const { activeAttachmentIDs } = queue;
  return {
    accept: CHAT_IMAGE_ACCEPT,
    add: ({ file }) => addImage(client, file, queue),
    remove: async (attachment) => {
      await removeImage(client, attachment);
      activeAttachmentIDs.delete(attachment.id);
    },
    send: async (attachment) => {
      if (!readImageMetadata(attachment)) throw new Error(UPLOAD_FAILED_MESSAGE);
      activeAttachmentIDs.delete(attachment.id);
      return { ...attachment, status: { type: 'complete' }, content: attachment.content ?? [] };
    }
  };
}
