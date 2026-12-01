import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listModuleResources } from './paneResources';

import type { ModulePack } from '../../convex/lib/courseSchema';

const pack = {
  id: 'copies-vs-shares',
  title: 'Copies vs shares',
  kicker: 'Why one key is not enough',
  minutes: 12,
  summary: 'Copies protect against loss. Shares protect against theft.',
  sections: [
    {
      id: 'two-doors',
      title: 'Two doors to the same vault',
      blocks: [
        { type: 'p', text: 'Imagine the master key lives on two servers.' },
        {
          type: 'video',
          youtubeId: 'abcdefghijk',
          title: 'Secret sharing explained',
          channel: 'Example Channel',
          startSec: 42,
          endSec: 300,
          conceptId: 'secret-sharing'
        },
        {
          type: 'article',
          url: 'https://example.com/shamir',
          title: 'How Shamir secret sharing works',
          site: 'example.com',
          conceptId: 'secret-sharing',
          minutes: 8
        }
      ]
    }
  ]
} as unknown as ModulePack;

test('a module lists its videos and articles in reading order', () => {
  assert.deepEqual(listModuleResources(pack), [
    {
      kind: 'video',
      title: 'Secret sharing explained',
      detail: 'Example Channel',
      href: 'https://www.youtube.com/watch?v=abcdefghijk&t=42s'
    },
    {
      kind: 'article',
      title: 'How Shamir secret sharing works',
      detail: 'example.com · 8 min',
      href: 'https://example.com/shamir'
    }
  ]);
});

test('a module that is still being written has no resources', () => {
  assert.deepEqual(listModuleResources(undefined), []);
});
