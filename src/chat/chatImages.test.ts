import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CHAT_CAMERA_ACCEPT,
  CHAT_CAMERA_CAPTURE,
  CHAT_IMAGE_ACCEPT,
  readAttachmentImage,
  readShrunkSize,
  readWrappedIndex,
  renameForMediaType
} from './chatImages';

import type { CompleteAttachment } from '@assistant-ui/react';

const sentPhoto: CompleteAttachment = {
  id: '0',
  type: 'image',
  name: 'notebook.jpg',
  contentType: 'image/jpeg',
  status: { type: 'complete' },
  content: [
    {
      type: 'image',
      image: 'https://storage.example/notebook',
      filename: 'notebook.jpg',
      providerMetadata: { deeply: { imageId: 'image-1', width: 1238, height: 929 } }
    }
  ]
};

describe('readShrunkSize', () => {
  it('keeps a small image as it is', () => {
    assert.deepEqual(readShrunkSize({ width: 800, height: 600 }), { width: 800, height: 600 });
  });

  it('shrinks a phone photo to about 1.15 megapixels', () => {
    const size = readShrunkSize({ width: 4032, height: 3024 });
    assert.deepEqual(size, { width: 1238, height: 929 });
    assert.ok(size.width * size.height <= 1_151_000);
  });

  it('caps a tall screenshot at 1568 pixels on its long edge', () => {
    assert.deepEqual(readShrunkSize({ width: 900, height: 3200 }), { width: 441, height: 1568 });
  });
});

describe('renameForMediaType', () => {
  it('gives an iPhone photo the extension of what was uploaded', () => {
    assert.equal(renameForMediaType('IMG_0001.HEIC', 'image/jpeg'), 'IMG_0001.jpg');
    assert.equal(renameForMediaType('diagram.webp', 'image/png'), 'diagram.png');
  });
});

describe('readAttachmentImage', () => {
  it('reads the url, the stored size and the file name as alt text', () => {
    assert.deepEqual(readAttachmentImage(sentPhoto), {
      url: 'https://storage.example/notebook',
      alt: 'notebook.jpg',
      caption: null,
      size: { width: 1238, height: 929 }
    });
  });

  it('prefers the caption for alt text once it exists', () => {
    const captioned: CompleteAttachment = {
      ...sentPhoto,
      content: [
        {
          type: 'image',
          image: 'https://storage.example/notebook',
          providerMetadata: {
            deeply: { imageId: 'image-1', width: 1238, height: 929, caption: 'A notebook page with part b circled.' }
          }
        }
      ]
    };
    assert.equal(readAttachmentImage(captioned)?.alt, 'A notebook page with part b circled.');
  });
});

describe('readWrappedIndex', () => {
  it('wraps from the last image to the first and back', () => {
    assert.equal(readWrappedIndex(4, 4), 0);
    assert.equal(readWrappedIndex(-1, 4), 3);
  });
});

describe('CHAT_IMAGE_ACCEPT', () => {
  const acceptedTypes = CHAT_IMAGE_ACCEPT.split(',');

  it('accepts any image type', () => {
    assert.ok(acceptedTypes.includes('image/*'));
    assert.ok(acceptedTypes.every((acceptedType) => acceptedType === 'image/*' || acceptedType.startsWith('.')));
  });

  it('still accepts HEIC photos whose file type the browser leaves empty', () => {
    assert.ok(acceptedTypes.includes('.heic'));
    assert.ok(acceptedTypes.includes('.heif'));
  });
});

describe('CHAT_CAMERA_ACCEPT', () => {
  it('names only the image MIME wildcard, because Android drops the camera when extensions are mixed in', () => {
    assert.equal(CHAT_CAMERA_ACCEPT, 'image/*');
    assert.ok(CHAT_CAMERA_ACCEPT.split(',').every((acceptedType) => !acceptedType.trim().startsWith('.')));
  });

  it('opens the rear camera', () => {
    assert.equal(CHAT_CAMERA_CAPTURE, 'environment');
  });

  it('lets every camera photo through the composer image filter', () => {
    assert.ok(CHAT_IMAGE_ACCEPT.split(',').includes(CHAT_CAMERA_ACCEPT));
  });
});
