import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { writeCaptions } from './captions';

import type { Id } from '../_generated/dataModel';
import type { ActionCtx } from '../_generated/server';
import type { TurnImage } from '../lib/types';

const messageId = 'message-1' as Id<'chatMessages'>;

const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70]);

const uncaptioned: TurnImage[] = [
  { imageId: 'image-1', storageId: 'storage-1' as Id<'_storage'>, mediaType: 'image/jpeg' }
];

interface SavedCaption {
  imageId: string;
  caption: string;
}

function buildActionContext(failedSaves: number) {
  const saved: SavedCaption[] = [];
  const retries: { delay: number; attempt: number }[] = [];
  let remainingFailures = failedSaves;
  const actionContext = {
    runQuery: async () => uncaptioned,
    storage: { get: async () => new Blob([jpegBytes], { type: 'image/jpeg' }) },
    runMutation: async (_reference: unknown, caption: SavedCaption) => {
      if (remainingFailures > 0) {
        remainingFailures -= 1;
        throw new Error('database busy');
      }
      saved.push(caption);
    },
    scheduler: {
      runAfter: async (delay: number, _reference: unknown, retry: { attempt: number }) => {
        retries.push({ delay, attempt: retry.attempt });
      }
    }
  };
  return { actionContext: actionContext as unknown as ActionCtx, saved, retries };
}

async function withFakeChat(run: () => Promise<void>) {
  const previous = process.env.CHAT_FAKE;
  process.env.CHAT_FAKE = '1';
  const originalError = console.error;
  console.error = () => {};
  try {
    await run();
  } finally {
    process.env.CHAT_FAKE = previous;
    console.error = originalError;
  }
}

describe('image captions', () => {
  it('asks the model about the real image bytes and saves the caption on the image', async () => {
    await withFakeChat(async () => {
      const { actionContext, saved, retries } = buildActionContext(0);
      await writeCaptions(actionContext, messageId, 0);
      assert.deepEqual(saved, [
        {
          imageId: 'image-1',
          caption: `An image the fixture model did not look at: image/jpeg, ${jpegBytes.byteLength} bytes.`
        }
      ]);
      assert.deepEqual(retries, []);
    });
  });

  it('retries once after a failure', async () => {
    await withFakeChat(async () => {
      const { actionContext, saved, retries } = buildActionContext(1);
      await writeCaptions(actionContext, messageId, 0);
      assert.deepEqual(saved, []);
      assert.equal(retries.length, 1);
      assert.equal(retries[0]?.attempt, 1);
    });
  });

  it('gives up after the retry fails too, leaving the file name in place', async () => {
    await withFakeChat(async () => {
      const { actionContext, saved, retries } = buildActionContext(1);
      await writeCaptions(actionContext, messageId, 1);
      assert.deepEqual(saved, []);
      assert.deepEqual(retries, []);
    });
  });
});
