import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { toModelMessage } from './chatHistory';
import { buildShownImagePart, buildStoredImagePart, checkUpload } from './chatImages';
import { CHAT_IMAGE_MAX_BYTES, DUPLICATE_IMAGE_MESSAGE, EMPTY_MESSAGE_MESSAGE } from './chatImages';
import { IMAGE_DIMENSIONS_MESSAGE, IMAGE_SIZE_MESSAGE, IMAGE_TYPE_MESSAGE } from './chatImages';
import { isPendingImageOf, readAbandonedCutoff, readImageFilename } from './chatImages';
import { readImageIds, TOO_MANY_IMAGES_MESSAGE, UNREADABLE_IMAGE_MESSAGE } from './chatImages';
import { readTurnInput } from './chats';

import type { Id } from '../_generated/dataModel';

function buildFilePart(imageId: string) {
  return {
    type: 'file',
    mediaType: 'image/jpeg',
    filename: `${imageId}.jpg`,
    url: 'https://images.example/ignored.jpg',
    providerMetadata: { deeply: { imageId } }
  };
}

const textPart = { type: 'text', text: 'What does this graph show?' };

const chatId = 'chat-1' as Id<'chats'>;

const messageId = 'message-1' as Id<'chatMessages'>;

describe('readTurnInput', () => {
  it('accepts an image with no text', () => {
    assert.deepEqual(readTurnInput([buildFilePart('image-1')]), {
      kind: 'accepted',
      text: '',
      imageIds: ['image-1'],
      quotes: []
    });
  });

  it('accepts text and images together, keeping image order', () => {
    const input = readTurnInput([buildFilePart('image-2'), buildFilePart('image-1'), textPart]);
    assert.deepEqual(input, { kind: 'accepted', text: textPart.text, imageIds: ['image-2', 'image-1'], quotes: [] });
  });

  it('rejects a message with no text and no image', () => {
    const input = readTurnInput([{ type: 'text', text: '   ' }]);
    assert.deepEqual(input, { kind: 'rejected', status: 400, message: EMPTY_MESSAGE_MESSAGE });
  });

  it('accepts four images and rejects a fifth', () => {
    const fourParts = ['image-1', 'image-2', 'image-3', 'image-4'].map(buildFilePart);
    assert.equal(readTurnInput(fourParts).kind, 'accepted');
    const input = readTurnInput([...fourParts, buildFilePart('image-5')]);
    assert.deepEqual(input, { kind: 'rejected', status: 400, message: TOO_MANY_IMAGES_MESSAGE });
  });

  it('rejects text over the length limit even with an image', () => {
    const input = readTurnInput([buildFilePart('image-1'), { type: 'text', text: 'a'.repeat(4001) }]);
    assert.equal(input.kind === 'rejected' && input.status, 413);
  });
});

describe('readImageIds', () => {
  it('rejects a file part that carries only a url', () => {
    const urlOnly = { type: 'file', mediaType: 'image/png', url: 'https://images.example/cat.png' };
    assert.deepEqual(readImageIds([urlOnly]), { kind: 'rejected', message: UNREADABLE_IMAGE_MESSAGE });
  });

  it('rejects an image id that is not a string', () => {
    const numbered = { type: 'file', providerMetadata: { deeply: { imageId: 7 } } };
    assert.deepEqual(readImageIds([numbered]), { kind: 'rejected', message: UNREADABLE_IMAGE_MESSAGE });
  });

  it('rejects the same image twice in one message', () => {
    const parts = [buildFilePart('image-1'), buildFilePart('image-1')];
    assert.deepEqual(readImageIds(parts), { kind: 'rejected', message: DUPLICATE_IMAGE_MESSAGE });
  });

  it('ignores parts that are not files', () => {
    assert.deepEqual(readImageIds([textPart, { type: 'step-start' }]), {
      kind: 'read',
      imageIds: []
    });
  });
});

describe('checkUpload', () => {
  const upload = { contentType: 'image/jpeg', byteSize: 400_000, width: 1568, height: 1176 };

  it('accepts a resized JPEG or PNG', () => {
    assert.deepEqual(checkUpload(upload), { kind: 'accepted', mediaType: 'image/jpeg' });
    assert.deepEqual(checkUpload({ ...upload, contentType: 'image/png' }), {
      kind: 'accepted',
      mediaType: 'image/png'
    });
  });

  it('rejects other file types and files with no type', () => {
    const rejected = { kind: 'rejected', message: IMAGE_TYPE_MESSAGE };
    assert.deepEqual(checkUpload({ ...upload, contentType: 'image/gif' }), rejected);
    assert.deepEqual(checkUpload({ ...upload, contentType: 'application/pdf' }), rejected);
    assert.deepEqual(checkUpload({ ...upload, contentType: undefined }), rejected);
  });

  it('accepts exactly 2 MB and rejects one byte more', () => {
    assert.equal(checkUpload({ ...upload, byteSize: CHAT_IMAGE_MAX_BYTES }).kind, 'accepted');
    const tooBig = checkUpload({ ...upload, byteSize: CHAT_IMAGE_MAX_BYTES + 1 });
    assert.deepEqual(tooBig, { kind: 'rejected', message: IMAGE_SIZE_MESSAGE });
  });

  it('rejects an edge over 1568, a zero edge or a fractional edge', () => {
    const rejected = { kind: 'rejected', message: IMAGE_DIMENSIONS_MESSAGE };
    assert.deepEqual(checkUpload({ ...upload, width: 1569 }), rejected);
    assert.deepEqual(checkUpload({ ...upload, height: 0 }), rejected);
    assert.deepEqual(checkUpload({ ...upload, height: 10.5 }), rejected);
  });
});

describe('isPendingImageOf', () => {
  const pending = { ownerId: 'user-a' };

  it('lets the owner attach a pending image', () => {
    assert.equal(isPendingImageOf(pending, 'user-a'), true);
  });

  it('refuses another user', () => {
    assert.equal(isPendingImageOf(pending, 'user-b'), false);
  });

  it('refuses an image already sent in a message', () => {
    assert.equal(isPendingImageOf({ ...pending, chatId, messageId }, 'user-a'), false);
  });

  it('refuses an image that does not exist', () => {
    assert.equal(isPendingImageOf(null, 'user-a'), false);
  });
});

describe('readAbandonedCutoff', () => {
  it('reaches back exactly 24 hours', () => {
    const now = Date.UTC(2026, 10, 30, 12);
    assert.equal(readAbandonedCutoff(now), Date.UTC(2026, 10, 29, 12));
  });
});

describe('readImageFilename', () => {
  it('flattens whitespace and falls back when empty', () => {
    assert.equal(readImageFilename('  my\nworking.jpg '), 'my working.jpg');
    assert.equal(readImageFilename('   '), 'image');
    assert.equal(readImageFilename('a'.repeat(300)).length, 120);
  });
});

describe('image parts', () => {
  const image = { imageId: 'image-1', mediaType: 'image/png' as const, filename: 'graph.png' };

  it('stores only the reference', () => {
    assert.deepEqual(buildStoredImagePart(image), { type: 'file', ...image });
  });

  it('shows the url with its size for the history', () => {
    const shown = buildShownImagePart({ ...image, url: 'https://images.example/graph', width: 800, height: 600 });
    assert.deepEqual(shown, {
      type: 'file',
      url: 'https://images.example/graph',
      mediaType: 'image/png',
      filename: 'graph.png',
      providerMetadata: { deeply: { imageId: 'image-1', width: 800, height: 600 } }
    });
  });

  it('carries the caption once it is written', () => {
    const caption = 'A line graph of loss falling over ten steps.';
    const shown = buildShownImagePart({
      ...image,
      url: 'https://images.example/graph',
      width: 800,
      height: 600,
      caption
    });
    assert.equal(shown.providerMetadata.deeply.caption, caption);
  });

  it('reaches the model as the real bytes next to the text', () => {
    const row = {
      id: 'message-1',
      role: 'user' as const,
      parts: [buildStoredImagePart(image), textPart],
      createdAt: 1
    };
    const bytes = new Uint8Array([0xff, 0xd8, 0xff]);
    const images = new Map([['image-1', { imageId: 'image-1', mediaType: 'image/png' as const, bytes }]]);
    assert.deepEqual(toModelMessage(row, images), {
      role: 'user',
      content: [
        { type: 'file', data: bytes, mediaType: 'image/png' },
        { type: 'text', text: textPart.text }
      ]
    });
  });

  it('falls back to a line naming the file when the bytes are missing', () => {
    const row = { id: 'message-1', role: 'user' as const, parts: [buildStoredImagePart(image)], createdAt: 1 };
    assert.deepEqual(toModelMessage(row), {
      role: 'user',
      content: [{ type: 'text', text: '[Image the learner shared: graph.png]' }]
    });
  });
});
