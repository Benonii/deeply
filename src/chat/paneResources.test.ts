import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listCourseResources, listModuleResources } from './paneResources';

import type { ModulePack } from '../../convex/lib/courseSchema';
import type { ShellModule } from '../platform/model';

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

test('a course lists resources grouped by module and skips modules without any', () => {
  const buildModule = (moduleNumber: number, title: string, modulePack: ModulePack | undefined) =>
    ({ id: `m${moduleNumber}`, ['n']: moduleNumber, title, pack: modulePack }) as unknown as ShellModule;
  const modules = [
    buildModule(1, 'Copies vs shares', pack),
    buildModule(2, 'Still being written', undefined),
    buildModule(3, 'Copies again', pack)
  ];
  const groups = listCourseResources(modules);
  assert.deepEqual(
    groups.map((group) => [group.moduleNumber, group.moduleTitle, group.resources.length]),
    [
      [1, 'Copies vs shares', 2],
      [3, 'Copies again', 2]
    ]
  );
});
